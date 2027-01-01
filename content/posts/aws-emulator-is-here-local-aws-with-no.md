---
title: AWS Emulator Is Here: Local AWS With No Account, No Deploy, and No Bill
labels: AWS, Developer Tools
url: /2026/11/aws-emulator-is-here-local-aws-with-no.html
imported: 64354c2be1cad971
---

![](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjs82MfJHl77Ce6fd6k8Q9p_XXu9XDL8alm8oLMB3lbbKUw9Bj3WKCdN0Qn3eMgcVOPC9V7siaOIZ14e-BfeNet8TULIELBe27Cn6f6qRPgMbftzfO028yJOk4EUGtYIV_FV2c1durXY6H-4cotmswoxYlgyIXDWzrEFn4cBiHDmeRRNyoLKjiAd5KWbWgv/w640-h360/AWS%20Emulator_%20Test%20Locally.png)

If you build on AWS, you know the loop. You change three lines that talk to DynamoDB, push, wait for the pipeline, and find out ten minutes later that the table name had a typo. So you write mocks to skip the wait. Then one day the mock says "sure, looks good" while real AWS says `ValidationException`, and you lose an afternoon working out which one was lying.

On November 11, AWS shipped something aimed right at that loop: **AWS Emulator**, an official local emulator of the AWS APIs. It runs on your laptop or in CI, your existing SDK and CLI calls go to it instead of the cloud, and you don't need an AWS account to use it.

It has only been out for a few days, so treat this post as a careful read of the announcement and the docs, not a battle-tested review. Even so, there's plenty here worth knowing about.

## The short version

- It's a local program that serves an AWS API endpoint. No console, no GUI.
- You keep the AWS CLI and SDKs you already use and point them at `https://127.0.0.1:9297`.
- Responses come back in milliseconds, because nothing is actually being provisioned.
- Everything lives in memory and disappears when the emulator stops.
- There's no extra fee, and the source is on GitHub under CC0 1.0.

## Why this isn't just another mock

Community tools like LocalStack and moto have carried a lot of test suites over the years, so local AWS is not a new idea. What's different here is where the emulator comes from and how it gets checked.

**It's generated from AWS's own API models.** These are the same published models the SDKs are built from. When AWS adds a service or an API, it shows up in the emulator, and the real behavior behind it gets filled in release by release. Anything that isn't implemented yet answers with a plain `501 Not Implemented` instead of faking a success.

**It tries to fail the way AWS fails.** For supported operations, a valid call returns what AWS would return, and a bad call returns the same error. The docs use a nice small example: ask for a DynamoDB table with a two-character name, and you get the same `ValidationException` about minimum length that the real service throws. That's exactly the class of bug hand-written mocks let through.

**The accuracy is published, misses included.** AWS maintains a suite of "fidelity tests", which are short SDK programs that run a workflow and assert what AWS really does, down to the exact error. Each release ships a per-service score (think "40 of 50 tests passing"), and failing tests stay in the suite on purpose as tracked gaps. I like this a lot. A tool that tells you where it's wrong is easier to trust than one that claims to be right everywhere.

## Getting it running

**On Linux**, it's a native package, so no container runtime is needed.

```bash
# RPM (x86_64)
sudo dnf install -y https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator-x86_64.rpm

# Debian / Ubuntu (amd64)
curl -fsSLo aws-emulator.deb https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator_amd64.deb
sudo apt-get install -y ./aws-emulator.deb

# Check it, then start it
aws-emulator -v
aws-emulator
```

There are aarch64 / arm64 packages as well.

**On macOS or Windows**, you run it in Docker from an image you build yourself. The [Docker guide](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-docker.html) has a short Dockerfile based on Amazon Linux 2023. Once that's in place:

```bash
docker build -t aws-emulator .
mkdir -p ~/.aws/emulator
docker run --rm --memory=2g --memory-swap=2g -p 127.0.0.1:9297:9297 \
  -e HOME="$HOME" -v "$HOME/.aws/emulator:$HOME/.aws/emulator" \
  aws-emulator -p 9297
```

**Then point your tools at it.** On startup the emulator generates a fresh access key, a config file, and a TLS certificate, and drops them in `~/.aws/emulator/<port>/`. In a second terminal:

```bash
export AWS_ENDPOINT_URL=https://127.0.0.1:9297
export AWS_SHARED_CREDENTIALS_FILE=~/.aws/emulator/9297/emulator_credentials
export AWS_CONFIG_FILE=~/.aws/emulator/9297/config
export AWS_CA_BUNDLE=~/.aws/emulator/9297/ca.pem
export AWS_EC2_METADATA_DISABLED=true
export AWS_DISABLE_HOST_PREFIX_INJECTION=true
export AWS_REGION=us-east-1
export AWS_DEFAULT_REGION=us-east-1

# Make sure real credentials can't sneak in
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN AWS_PROFILE
```

**Do this sanity check before anything else:**

```bash
aws sts get-caller-identity
```

If the account comes back as `000000000000`, you're talking to the emulator. If you see your real account ID, stop right there, because your commands are going to actual AWS.

From here it's the CLI you already know:

```bash
aws s3api create-bucket --bucket my-test-bucket
aws s3api list-buckets
```

Press Ctrl+C when you're done. The buckets, the keys, and the certificate all go away with the process.

## Or let Claude Code do the setup

If you already work with Claude Code, you can skip most of the typing above. There are two ways to go about it.

### The official route: the `aws-emulator` skill

You need AWS CLI 2.35.0 or later (`aws --version` will tell you). Then run:

```bash
aws agent-toolkit add-skill --skill-name aws-emulator --region us-east-1
```

That installs the skill for the coding agents the AWS CLI finds on your machine. The docs name Claude Code, Cursor, and Kiro as examples. After that, open Claude Code in your project and type:

```text
Install AWS Emulator and point my project at it.
```

The agent picks the Linux package or Docker based on your OS, starts the emulator, connects the CLI or your SDK, and sorts out certificate and signing errors along the way. It asks before it runs `sudo` or edits your shell profile.

### The longer prompt: when you want to stay in control

The one-liner is fine, but I prefer telling the agent exactly where the guard rails are, especially around real AWS credentials. This prompt also works if the skill isn't installed. Paste it into Claude Code from your project root:

```text
Set up AWS Emulator on this machine and connect this project to it.
Work through the steps in order. Ask me before anything that needs sudo
or that writes outside this project folder.

1. Prerequisites: run `aws --version` and confirm AWS CLI v2 is 2.35.0 or
   later. If it is older or missing, tell me and stop.

2. Try the official skill first:
   `aws agent-toolkit add-skill --skill-name aws-emulator --region us-east-1`
   If it installs, use that skill for the remaining steps. If it fails,
   carry on manually.

3. Detect my OS and CPU architecture, then install:
   - Linux: install the RPM or Debian package for my architecture by
     following
     https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-linux.html
     and confirm with `aws-emulator -v`.
   - macOS or Windows: check that Docker is running, then build the image
     from the Dockerfile in
     https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-docker.html
     (use the aarch64 package on Arm machines such as Apple silicon).

4. Start the emulator in the background on port 9297. If that port is
   taken, pick a free one and tell me which. Poll
   https://127.0.0.1:<port>/__admin/health using the emulator's ca.pem
   until it returns "ok", for up to 30 seconds.

5. Create `emulator-env.sh` in the project root. It should export
   AWS_ENDPOINT_URL, AWS_SHARED_CREDENTIALS_FILE, AWS_CONFIG_FILE,
   AWS_CA_BUNDLE, AWS_EC2_METADATA_DISABLED=true,
   AWS_DISABLE_HOST_PREFIX_INJECTION=true, AWS_REGION and
   AWS_DEFAULT_REGION, using https://127.0.0.1:<port> and the files in
   ~/.aws/emulator/<port>/. It should also unset AWS_ACCESS_KEY_ID,
   AWS_SECRET_ACCESS_KEY, AWS_SESSION_TOKEN and AWS_PROFILE. Add the
   certificate setting this project's SDK needs: NODE_EXTRA_CA_CERTS for
   Node.js, JAVA_TOOL_OPTIONS with truststore.p12 for Java, SSL_CERT_FILE
   for Rust or .NET. Follow
   https://docs.aws.amazon.com/emulator/latest/userguide/point-sdk-to-emulator.html
   for exact values.

6. Verify: source that file and run `aws sts get-caller-identity`. The
   account must be 000000000000. If you see any other account ID, stop
   immediately and tell me, because commands are reaching real AWS.

7. Smoke test: create an S3 bucket and a DynamoDB table, list them, then
   delete them.

8. Read through this project, list the AWS services and API calls it
   uses, and tell me which ones may not behave the same on the emulator
   (anything that depends on IAM policy enforcement, more than one
   Region, or operations that return 501 Not Implemented).

9. Finish with a short summary: how to start and stop the emulator, how
   to load `emulator-env.sh`, and anything that went wrong.

Rules:
- Use 127.0.0.1, never localhost.
- Do not edit my shell profile, ~/.aws/credentials or ~/.aws/config.
- Never run a command against my real AWS account.
- The emulator's keys and certificate change on every start, so read
  them from its folder instead of hardcoding them.
```

A few notes on why it's written this way. The account ID check in step 6 is a hard stop on purpose, because the worst outcome here is an agent happily creating test resources in a real account. Keeping the variables in a project file instead of your shell profile means a new terminal talks to real AWS as usual, and nothing surprising happens next week. And step 8 is the one I'd keep even if you trim everything else, since it tells you up front which parts of your project the emulator can't vouch for.

## Built for parallel work, and for agents

Every emulator you start gets its own port, its own keys, and its own in-memory state. Start a second one with `aws-emulator -p 9300` and the two know nothing about each other. That matters more than it sounds. Parallel CI jobs can't trip over each other's resources, and nobody has to clean up a shared dev account after a flaky test run.

AWS is also open about who else this is for: AI coding agents. The example in the announcement is an agent creating a DynamoDB table, testing against it offline, and fixing its own code before anything gets deployed. The agent gets a realistic AWS to make mistakes against, and it never needs your real credentials. That's the thinking behind the `aws-emulator` skill from the previous section.

Rust developers get one extra: an embedded mode that runs the emulator inside the test process, with separate state for each instance.

## What it won't do

This is the section I'd read twice before moving a test suite over.

- **It doesn't evaluate IAM.** Neither IAM policies nor resource policies are enforced the way AWS enforces them. A passing test tells you nothing about permissions, so security testing still belongs on real AWS.
- **One Region, one account per emulator.** It accepts any Region or account ID but doesn't separate resources by them. For multi-Region tests, run one emulator per Region.
- **Control plane first.** Create, describe, update, and delete calls match AWS most closely. Data plane behavior and support for CloudFormation, Terraform, and CDK vary by service.
- **It isn't built for load or long uptime.** Start it for a test run, stop it afterwards, or pass `--idle-timeout` and let it shut itself down.
- **Verified against one Region.** Behavior is checked against `us-west-2` (global services against `us-east-1`), so Regional differences won't show up.
- **Memory is the limit.** All state sits in RAM on your machine.

And to state the obvious: it's a dev and test tool, not somewhere to run production.

## Small gotchas worth knowing

- **Use `127.0.0.1`, not `localhost`.** With `localhost`, the JavaScript, Java, and Go SDKs put the S3 bucket name into the hostname, and the emulator doesn't accept that.
- **Give the emulator its own terminal.** `AWS_CA_BUNDLE` replaces the default trust store, so calls to real AWS from that same shell will fail. Annoying if you forget, but also a decent safety net.
- **Keys and certificates regenerate on every start.** Don't hardcode them in CI. Read them from the emulator's folder each run.
- **Some SDKs need one more setting to trust the certificate.** Node.js wants `NODE_EXTRA_CA_CERTS`, Java wants the generated `truststore.p12`, and Rust and .NET want `SSL_CERT_FILE`.
- **Telemetry is on by default.** It sends anonymous usage and error data, not your requests, responses, or resource data, and you can turn it off.

## So, should you use it?

If your team does any of the following, I think it's worth an afternoon:

- Runs integration tests on pull requests and would rather not hand AWS credentials to CI
- Maintains a pile of hand-written mocks that drift away from reality
- Onboards new engineers or runs workshops and is tired of provisioning accounts for everyone
- Lets coding agents write infrastructure-touching code

If your tests are mostly about permissions, Region-specific behavior, or performance under load, this won't replace real AWS, and AWS says as much.

My plan is to start small. Pick one test suite that currently leans on mocks or a shared dev account, run it against the emulator, and look up the fidelity score for the services you depend on before trusting a green run. If the score is solid for your services, you've just bought back a lot of waiting time. If it isn't, you'll know exactly which gaps to watch in the next release.

A faster inner loop with no account and no bill is an easy thing to like. The published fidelity scores are what make me think this one will hold up.

---

### Further reading

- [AWS announcement: AWS Emulator is now available](https://aws.amazon.com/about-aws/whats-new/2026/11/aws-emulator-now-available/)
- [AWS Emulator product page](https://aws.amazon.com/products/developer-tools/emulator/)
- [What is AWS Emulator? (limitations, platform support)](https://docs.aws.amazon.com/emulator/latest/userguide/what-is-service.html)
- [Getting started](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started.html)
- [Getting started with an AI coding agent](https://docs.aws.amazon.com/emulator/latest/userguide/getting-started-agent.html)
- [Pointing your AWS SDK at AWS Emulator](https://docs.aws.amazon.com/emulator/latest/userguide/point-sdk-to-emulator.html)
- [Fidelity in AWS Emulator](https://docs.aws.amazon.com/emulator/latest/userguide/fidelity.html)
- [Source code on GitHub](https://github.com/aws/aws-emulator)
