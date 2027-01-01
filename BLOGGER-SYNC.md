# Write in GitHub, publish on the blog

Put a Markdown file in `content/`, push to `main`, and GitHub updates that one page on the blog.

```
content/
  posts/     one file = one post
  pages/     one file = one page (About, Contact ...)
  images/    pictures for your posts
```

You can also write on a private page instead of in files: see `editor/README.md`.

## A new post

Save this as `content/posts/secure-s3-terraform.md`:

```
---
title: Secure S3 Buckets with Terraform
labels: AWS, Security
description: Make a private, encrypted S3 bucket with Terraform, step by step.
---

Your text. **Bold**, lists, tables and code blocks all work.

![What the picture shows](../images/bucket.png)
```

- The **file name** becomes the address: `/2027/01/secure-s3-terraform.html`. Keep it short, because Blogger cuts long ones.
- Add `draft: true` to only save a draft. Remove that line to publish. This repository is public, so people can read drafts here.
- All other blocks (tabs, notes, diagrams, sliders) are in MARKDOWN-GUIDE.md.

## What happens on a push

| You do | The blog |
| --- | --- |
| Add a file | Gets a new post |
| Change a file, or a picture in it | Only that post is updated |
| Rename a file | Same post, same address |
| Delete a file | The post stays. Delete it in Blogger if you want |
| Nothing | Posts without a file are never touched |

- A synced post is changed in GitHub, not in Blogger: the next change of the file replaces what you typed in Blogger.
- The old version of every changed page is kept for 90 days: Actions > the run > Artifacts > `before`.
- A file with a real key, a missing picture or no title is skipped with a message. The other files still go through.
- Blogger has no way to set the **Search description** from outside. Paste it in Blogger yourself.

## Posts that were already on the blog

They were copied into `content/` on January 1, 2027. Each has an `imported:` line: as long as you do not edit the file, the blog keeps its original. If you change only the `labels:`, only the topics change on the blog. After any other edit, the file replaces the whole post. Leave the `imported:` and `url:` lines as they are.

To connect a post that you wrote in Blogger later, copy its text into a new file and add its address:

```
---
title: The same title
url: /2025/09/github-oidc-aws-terraform.html
---
```

## Connect GitHub to Blogger (once)

1. Open <https://console.cloud.google.com/projectcreate>, sign in with the Google account that owns the blog, and create a project.
2. Open <https://console.cloud.google.com/apis/library/blogger.googleapis.com> and click **Enable**.
3. Open <https://console.cloud.google.com/auth/overview>, click **Get started**, and choose **External**. Open **Branding** and fill in the app name, your emails, the home page `https://www.cybertechmind.com`, the privacy link `https://www.cybertechmind.com/p/privacy-policy.html` and the authorized domain `cybertechmind.com`. Add no logo. Then open **Audience** and click **Publish app**. Without this, the login is refused or stops working after 7 days.
4. Open <https://console.cloud.google.com/auth/clients>, click **Create client**, choose **Desktop app**, and download the JSON file.
5. In the folder of this repository, on your computer, run:

   ```bash
   python3 tools/blogger_login.py ~/Downloads/client_secret_*.json
   ```

   If the file is somewhere else, change the path. Google says that it has not verified the app. It is your own app: click **Advanced**, then **Go to ...**, and allow access.
   With the GitHub CLI the three secrets are saved by themselves. Without it, copy them to Settings > Secrets and variables > Actions.
6. Delete the downloaded file. Never put these values into a file here or into a chat.

Then open **Actions > Blogger > Run workflow**, or push a file.

If a run says that the Google login has expired, do step 5 again.
