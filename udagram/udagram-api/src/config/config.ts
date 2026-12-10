import * as dotenv from "dotenv";
dotenv.config();

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function applicationPort(): number {
  const value = process.env.PORT;
  if (value === undefined) {
    return 8080;
  }
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }
  return Number(value);
}

export const config = {
  username: requiredEnv("POSTGRES_USERNAME"),
  password: process.env.POSTGRES_PASSWORD,
  database: requiredEnv("POSTGRES_DB"),
  host: requiredEnv("POSTGRES_HOST"),
  aws_region: process.env.AWS_REGION,
  aws_profile: process.env.AWS_PROFILE,
  aws_media_bucket: process.env.AWS_BUCKET,
  url: process.env.URL,
  port: applicationPort(),
  jwt: {
    secret: requiredEnv("JWT_SECRET"),
  },
};
