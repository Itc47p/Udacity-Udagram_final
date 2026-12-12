import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import textwrap
import unittest


SCRIPT = Path(__file__).with_name("configure_api_environment.py")
CONFIG = Path(__file__).with_name("config.yml")


class ConfigureApiEnvironmentTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        directory = Path(self.temp.name)
        aws = directory / "aws"
        aws.write_text(
            "#!/usr/bin/env python3\n"
            "import json, os, pathlib, sys\n"
            "arg = sys.argv[sys.argv.index('--option-settings') + 1]\n"
            "source = pathlib.Path(arg[7:])\n"
            "pathlib.Path(os.environ['CAPTURE']).write_text(json.dumps("
            "{'options': json.loads(source.read_text()), 'path': str(source), "
            "'mode': source.stat().st_mode & 0o777, 'args': sys.argv[1:]}))\n"
            "sys.exit(int(os.environ.get('AWS_EXIT', '0')))\n"
        )
        aws.chmod(0o700)
        self.capture = directory / "capture.json"
        self.env = {
            **os.environ,
            "PATH": self.temp.name + os.pathsep + os.environ["PATH"],
            "CAPTURE": str(self.capture),
            "EB_ENV_NAME": "test-environment",
            "AWS_REGION": "test-region",
            "MEDIA_BUCKET": "test-media",
            "POSTGRES_USERNAME": "test-user",
            "POSTGRES_PASSWORD": 'test,"password',
            "POSTGRES_DB": "test-db",
            "POSTGRES_HOST": "test-host",
            "JWT_SECRET": 'test,"secret',
            "POSTGRES_SSL_CA": "test-ca.pem",
            "URL": "https://frontend.example",
        }

    def run_script(self):
        return subprocess.run(
            [sys.executable, str(SCRIPT)], env=self.env, capture_output=True, text=True
        )

    def test_passes_configuration_privately_and_removes_temporary_file(self):
        result = self.run_script()
        self.assertEqual(result.returncode, 0, result.stderr)
        captured = json.loads(self.capture.read_text())
        settings = {item["OptionName"]: item["Value"] for item in captured["options"]}
        self.assertEqual(settings["AWS_BUCKET"], "test-media")
        self.assertEqual(settings["POSTGRES_PASSWORD"], self.env["POSTGRES_PASSWORD"])
        self.assertEqual(settings["JWT_SECRET"], self.env["JWT_SECRET"])
        self.assertEqual(settings["POSTGRES_SSL_CA"], "test-ca.pem")
        self.assertTrue(all(
            item["Namespace"] == "aws:elasticbeanstalk:application:environment"
            for item in captured["options"]
        ))
        self.assertIn(self.env["EB_ENV_NAME"], captured["args"])
        self.assertIn(self.env["AWS_REGION"], captured["args"])
        self.assertEqual(captured["mode"], 0o600)
        self.assertFalse(Path(captured["path"]).exists())
        self.assertNotIn(self.env["JWT_SECRET"], result.stdout + result.stderr)

    def test_missing_secret_fails_before_invoking_aws(self):
        self.env["JWT_SECRET"] = ""
        result = self.run_script()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("JWT_SECRET", result.stderr)
        self.assertFalse(self.capture.exists())

    def test_aws_failure_is_propagated_and_temporary_file_removed(self):
        self.env["AWS_EXIT"] = "2"
        result = self.run_script()
        self.assertNotEqual(result.returncode, 0)
        captured = json.loads(self.capture.read_text())
        self.assertFalse(Path(captured["path"]).exists())


class DeployApiTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        directory = Path(self.temp.name)
        aws = directory / "aws"
        aws.write_text(
            "#!/usr/bin/env python3\n"
            "import json, os, pathlib, sys\n"
            "args = sys.argv[1:]\n"
            "log = pathlib.Path(os.environ['AWS_LOG'])\n"
            "with log.open('a') as output: output.write(json.dumps(args) + '\\n')\n"
            "if args[:2] == ['elasticbeanstalk', 'wait']:\n"
            "    print('aws: error: argument operation: Invalid choice', file=sys.stderr)\n"
            "    sys.exit(2)\n"
            "if args[:2] == ['elasticbeanstalk', 'describe-environments']:\n"
            "    if 'Environments[0].VersionLabel' in args:\n"
            "        print('old-version' if os.environ.get('STAY_OLD_VERSION') else 'build-123')\n"
            "        sys.exit(0)\n"
            "    calls = sum('describe-environments' in line for line in log.read_text().splitlines())\n"
            "    print('Ready' if calls == 1 or (calls >= 3 and not os.environ.get('STAY_UPDATING')) else 'Updating')\n"
        )
        aws.chmod(0o700)
        sleep = directory / "sleep"
        sleep.write_text("#!/bin/sh\nexit 0\n")
        sleep.chmod(0o700)
        self.log = directory / "aws.log"
        self.env = {
            **os.environ,
            "PATH": self.temp.name + os.pathsep + os.environ["PATH"],
            "AWS_LOG": str(self.log),
            "AWS_REGION": "test-region",
            "EB_ENV_NAME": "test-environment",
            "EB_APP_NAME": "test-app",
            "AWS_EB_SOURCE_BUCKET": "test-bucket",
            "CIRCLE_BUILD_NUM": "123",
            "MEDIA_BUCKET": "test-media",
            "POSTGRES_USERNAME": "test-user",
            "POSTGRES_PASSWORD": "test-password",
            "POSTGRES_DB": "test-db",
            "POSTGRES_HOST": "test-host",
            "JWT_SECRET": "test-secret",
        }

    def run_deploy(self):
        config = CONFIG.read_text()
        block = config.split(
            "name: Apply CircleCI runtime secrets to Elastic Beanstalk and deploy API\n"
            "          command: |\n",
            1,
        )[1]
        command = textwrap.dedent(block.split("\n      - run:", 1)[0])
        return subprocess.run(
            ["bash", "-eo", "pipefail", "-c", command],
            cwd=CONFIG.parent.parent, env=self.env, capture_output=True, text=True,
        )

    def calls(self):
        return [json.loads(line) for line in self.log.read_text().splitlines()]

    def test_waits_for_configuration_update_before_deploying_version(self):
        result = self.run_deploy()
        self.assertEqual(result.returncode, 0, result.stderr)
        calls = self.calls()
        describe = [i for i, args in enumerate(calls) if "describe-environments" in args]
        version = next(i for i, args in enumerate(calls) if "--version-label" in args and "update-environment" in args)
        self.assertGreaterEqual(len(describe), 3)
        self.assertTrue(any(i < version for i in describe))
        self.assertTrue(any(i > version and "Environments[0].VersionLabel" in calls[i] for i in describe))

    def test_does_not_deploy_version_if_configuration_update_times_out(self):
        self.env["STAY_UPDATING"] = "1"
        result = self.run_deploy()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("did not become ready", result.stderr)
        self.assertFalse(any(
            "update-environment" in args and "--version-label" in args
            for args in self.calls()
        ))

    def test_fails_if_new_version_never_becomes_ready(self):
        self.env["STAY_OLD_VERSION"] = "1"
        result = self.run_deploy()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("did not become ready", result.stderr)


if __name__ == "__main__":
    unittest.main()
