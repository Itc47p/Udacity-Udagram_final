import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


SCRIPT = Path(__file__).with_name("configure_api_environment.py")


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


if __name__ == "__main__":
    unittest.main()
