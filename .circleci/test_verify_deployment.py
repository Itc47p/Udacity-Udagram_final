import os
from pathlib import Path
import subprocess
import tempfile
import unittest


SCRIPT = Path(__file__).with_name("verify_deployment.sh")


class VerifyDeploymentTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        directory = Path(self.temp.name)
        self.log = directory / "requests"
        curl = directory / "curl"
        curl.write_text(
            "#!/bin/sh\n"
            "printf '%s\\n' \"$*\" >> \"$REQUEST_LOG\"\n"
            "if [ \"$FAIL_REQUEST\" = yes ]; then exit 22; fi\n"
            "printf '%s' \"$RESPONSE\"\n"
        )
        curl.chmod(0o700)
        sleep = directory / "sleep"
        sleep.write_text("#!/bin/sh\nexit 0\n")
        sleep.chmod(0o700)
        self.env = {
            **os.environ,
            "PATH": self.temp.name + os.pathsep + os.environ["PATH"],
            "REQUEST_LOG": str(self.log),
            "API_URL": "http://api.example/api/v0/",
            "FRONTEND_URL": "http://frontend.example/",
            "FAIL_REQUEST": "no",
            "RESPONSE": "V0",
        }

    def run_check(self, target):
        return subprocess.run(
            ["bash", str(SCRIPT), target], env=self.env, capture_output=True, text=True
        )

    def test_api_checks_existing_endpoint(self):
        result = self.run_check("api")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("http://api.example/api/v0/", self.log.read_text())
        self.assertNotIn("/health", self.log.read_text())

    def test_failed_api_requests_fail_after_retries(self):
        self.env["FAIL_REQUEST"] = "yes"
        result = self.run_check("api")
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(len(self.log.read_text().splitlines()), 30)

    def test_frontend_must_return_application_html(self):
        self.env["RESPONSE"] = "<html><app-root></app-root></html>"
        self.assertEqual(self.run_check("frontend").returncode, 0)
        self.env["RESPONSE"] = "<html>Error</html>"
        self.assertNotEqual(self.run_check("frontend").returncode, 0)


if __name__ == "__main__":
    unittest.main()
