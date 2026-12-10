import { readFileSync } from "fs";
import { Sequelize } from "sequelize-typescript";
import { config } from "./config/config";

const caPath = process.env.POSTGRES_SSL_CA;
let dialectOptions;
if (caPath !== undefined) {
  const ca = readFileSync(caPath, "utf8");
  if (!ca.trim()) {
    throw new Error("POSTGRES_SSL_CA must point to a non-empty CA certificate file");
  }
  dialectOptions = { ssl: { ca, rejectUnauthorized: true } };
}

export const sequelize = new Sequelize({
  username: config.username,
  password: config.password,
  database: config.database,
  host: config.host,

  dialect: "postgres",
  dialectOptions,
  storage: ":memory:",
});
