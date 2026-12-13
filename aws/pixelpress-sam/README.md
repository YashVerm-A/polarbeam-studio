# PixelPress on AWS

The production blueprint behind the [PixelPress demo](../../projects/pixelpress/):
**S3 → Lambda → S3 → CloudFront**, no servers and no idle bill.

The browser demo on GitHub Pages is deliberately server-free. This folder is the
optional real-world version for a client who wants images processed on upload,
stored privately, and served from the edge.

## What the stack creates

| Resource         | Purpose                                                              |
| ---------------- | -------------------------------------------------------------------- |
| Source bucket    | Private. Upload originals under `uploads/`.                          |
| Processor Lambda | Python 3.12 + Pillow. Resizes, strips metadata, writes WebP or JPEG. |
| Output bucket    | Private. Holds the optimized files.                                  |
| CloudFront + OAC | Reads the private output bucket and serves it over HTTPS.            |
| S3 event         | Fires on every `ObjectCreated` under `uploads/`.                     |

The Lambda is triggered only when an upload arrives. There is no EC2 instance,
no database, and no NAT gateway.

## Deploy

Prerequisites: an AWS account, the [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html),
and credentials with permission to create the resources above.

```bash
cd aws/pixelpress-sam
sam build
sam deploy --guided
```

Suggested answers for the guided deploy:

- Stack name: `pixelpress`
- Region: one close to the audience
- `MaxEdge`: `2000`
- `Quality`: `80`
- `OutputFormat`: `webp`
- `PriceClass`: `PriceClass_100`
- Allow SAM to create IAM roles: **yes**

SAM prints the stack outputs when it finishes. The three you need are
`SourceBucketName`, `DistributionDomainName`, and `UploadExample`.

## Try it

```bash
aws s3 cp photo.jpg s3://<SourceBucketName>/uploads/photo.jpg
aws logs tail /aws/lambda/<FunctionName> --follow
```

After the function finishes, request:

```text
https://<DistributionDomainName>/optimized/photo.webp
```

The output name mirrors the source path below `uploads/`, with the extension
changed to `.webp` (or `.jpg` when `OutputFormat` is `jpeg`). You can upload a
PNG, JPEG, or WebP up to 40 MB; anything else is skipped with a log line.

### Troubleshooting

| Symptom                     | Check                                                                                   |
| --------------------------- | --------------------------------------------------------------------------------------- |
| Nothing happens             | Is the object under `uploads/`? Look at the source bucket's event notification.         |
| 403 from CloudFront         | Wait for the distribution to finish deploying; confirm the output object exists.        |
| 404 from CloudFront         | The output key keeps the source folder shape and swaps the extension.                   |
| Lambda error                | `aws logs tail /aws/lambda/<FunctionName> --follow`; Pillow is packaged by `sam build`. |
| Stale image after overwrite | Objects are cached for a year. Use a new filename or invalidate the path.               |

The function logs and skips bad records instead of retrying forever. That keeps
a corrupt upload from becoming a poison pill; monitor the `skipped` array in the
invocation result or the CloudWatch logs if you need an alert.

## Cost

For a small catalogue this can sit inside the AWS Free Tier, but it is not
literally guaranteed to be $0. Rough shape for 10,000 images at 2 MB:

| Service    | Rough usage                   | Notes                                                 |
| ---------- | ----------------------------- | ----------------------------------------------------- |
| S3         | ~20 GB in, ~5 GB out          | Pennies per GB; lifecycle rules can expire originals. |
| Lambda     | 10k invocations, ~1 GB-s each | Well inside the monthly free tier.                    |
| CloudFront | ~5 GB transfer + 10k requests | Inside the 1 TB free tier in year one.                |
| Requests   | 20k PUTs + reads              | About a dollar per 100k PUTs at list price.           |

Set a billing alarm anyway. Prices and free-tier terms change; the SAM template
is a starting point, not a quote.

## Configuration

Parameters are passed as environment variables:

| Variable          | Default    | Meaning                                               |
| ----------------- | ---------- | ----------------------------------------------------- |
| `MAX_EDGE`        | `2000`     | Longest output edge in pixels. `0` disables resizing. |
| `QUALITY`         | `80`       | Encoder quality; 35–95.                               |
| `OUTPUT_FORMAT`   | `webp`     | `webp` or `jpeg`.                                     |
| `MAX_INPUT_BYTES` | `41943040` | Skip anything larger (40 MB).                         |

Redeploy with `sam deploy` after changing them:

```bash
sam deploy --parameter-overrides MaxEdge=1600 Quality=75 OutputFormat=webp
```

## Clean up

```bash
sam delete --stack-name pixelpress
```

The buckets must be empty before CloudFormation can delete them. Empty them
first if you uploaded test files.

## Security notes

- Both buckets block public access; CloudFront reaches the output bucket through
  an Origin Access Control, not a public bucket policy.
- The Lambda role can read only the source bucket and write only the output
  bucket.
- Uploaded images are treated as untrusted input: size, content type, extension,
  and decoded pixel count are checked.
- CloudFront caches optimized files for one year. In a real product, consider
  content-hashed keys so a changed image gets a new URL automatically.

## Related

- [PixelPress demo](../../projects/pixelpress/) — the browser optimizer.
- [CutOut](../../projects/cutout/) — background removal with a Python service.
- [Polarbeam Studio](../../) — the portfolio hub.
