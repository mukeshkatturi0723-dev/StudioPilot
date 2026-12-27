# StudioPilot Production Deployment Guide

## 1. AWS Setup (Cognito + DynamoDB — Zero Changes to FieldFrost)

A dedicated CloudFormation template is provided at [infra/studiopilot-aws.yaml](infra/studiopilot-aws.yaml). It:
- Adds a **separate public SPA App Client** (`studiopilot-prod-spa-client`, no secret) inside the existing Cognito User Pool `ap-south-1_rg8AO3qwX` (**does NOT modify or delete FieldFrost resources**).
- Creates a **dedicated DynamoDB table** (`studiopilot-prod`, `PAY_PER_REQUEST`, SSE encryption, `DeletionPolicy: Retain`).

### Deploy AWS Stack (use IAM SSO profile, NOT root!)
```powershell
# 1. Sign in via your existing SSO profile
aws sso login --profile AdministratorAccess-463203688204

# 2. Verify identity (confirm NOT :root)
aws sts get-caller-identity --profile AdministratorAccess-463203688204 --region ap-south-1

# 3. Inspect existing Cognito pool email configuration (read-only)
aws cognito-idp describe-user-pool --user-pool-id ap-south-1_rg8AO3qwX --region ap-south-1 --profile AdministratorAccess-463203688204 --query "UserPool.{Name:Name,AutoVerified:AutoVerifiedAttributes,EmailConfig:EmailConfiguration,Policies:Policies}"

# 4. Deploy dedicated StudioPilot stack
aws cloudformation deploy `
  --template-file infra/studiopilot-aws.yaml `
  --stack-name studiopilot-prod `
  --region ap-south-1 `
  --profile AdministratorAccess-463203688204 `
  --parameter-overrides ExistingCognitoUserPoolId=ap-south-1_rg8AO3qwX EnvironmentName=prod

# 5. Read outputs (StudioPilotCognitoClientId & DynamoDbTableName)
aws cloudformation describe-stacks `
  --stack-name studiopilot-prod `
  --region ap-south-1 `
  --profile AdministratorAccess-463203688204 `
  --query "Stacks[0].Outputs"
```

> **Windows TLS Note**: If `aws` CLI reports `SSL: CERTIFICATE_VERIFY_FAILED`, check whether an antivirus/HTTPS proxy root CA is installed in Windows Certificate Manager and export that root CA to a `.pem` file, then set `$env:AWS_CA_BUNDLE="C:\path\to\root-ca.pem"`. Never disable TLS verification.

---

## 2. GitHub & Vercel Deployment

### Environment Variables in Vercel Project Settings
Add these values directly in **Vercel Dashboard → Project Settings → Environment Variables** (never commit secrets):

**Frontend (Vite build-time)**:
- `VITE_AWS_REGION` = `ap-south-1`
- `VITE_COGNITO_USER_POOL_ID` = `ap-south-1_rg8AO3qwX`
- `VITE_COGNITO_USER_POOL_CLIENT_ID` = `<StudioPilotCognitoClientId output>`

**Backend (Serverless runtime)**:
- `FAL_KEY` = `<your fal.ai API key>`
- `AWS_REGION` = `ap-south-1`
- `COGNITO_USER_POOL_ID` = `ap-south-1_rg8AO3qwX`
- `COGNITO_CLIENT_ID` = `<StudioPilotCognitoClientId output>`
- `DB_PROVIDER` = `dynamodb`
- `DYNAMODB_TABLE_NAME` = `studiopilot-prod`
- `AWS_ACCESS_KEY_ID` = `<least-privilege IAM user scoped ONLY to studiopilot-prod DynamoDB table>`
- `AWS_SECRET_ACCESS_KEY` = `<secret for that scoped IAM user>`
- `CORS_ORIGIN` = `https://<your-production-domain>`

*(Important: On Vercel serverless, **never** set `DB_PROVIDER=sqlite` for production persistence.)*
