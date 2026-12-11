import json
import os
import subprocess
import sys
import tempfile


def required(name):
    value = os.environ.get(name, "")
    if not value.strip():
        raise ValueError("Missing required environment variable: " + name)
    return value


def main():
    environment = required("EB_ENV_NAME")
    region = required("AWS_REGION")
    settings = {
        "AWS_REGION": region,
        "AWS_BUCKET": required("MEDIA_BUCKET"),
        "POSTGRES_USERNAME": required("POSTGRES_USERNAME"),
        "POSTGRES_PASSWORD": required("POSTGRES_PASSWORD"),
        "POSTGRES_DB": required("POSTGRES_DB"),
        "POSTGRES_HOST": required("POSTGRES_HOST"),
        "JWT_SECRET": required("JWT_SECRET"),
    }
    for name in ("POSTGRES_SSL_CA", "URL"):
        if os.environ.get(name):
            settings[name] = os.environ[name]

    options = [
        {
            "Namespace": "aws:elasticbeanstalk:application:environment",
            "OptionName": name,
            "Value": value,
        }
        for name, value in settings.items()
    ]
    with tempfile.TemporaryDirectory(prefix="udagram-eb-") as directory:
        filename = os.path.join(directory, "options.json")
        fd = os.open(filename, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as output:
            json.dump(options, output)
        subprocess.run(
            [
                "aws", "elasticbeanstalk", "update-environment",
                "--environment-name", environment,
                "--region", region,
                "--option-settings", "file://" + filename,
            ],
            check=True,
        )


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        print("Failed to configure API environment: " + str(error), file=sys.stderr)
        sys.exit(1)
