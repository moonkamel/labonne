import hashlib
import os
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def make_zip(path):
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("installation.txt", "lisez-moi")
        z.writestr("ns/liblist.gam", 'game "Natural Selection"\n')
    return hashlib.sha256(path.read_bytes()).hexdigest()


def fetch(archive, sha256, work, target="ns"):
    prefix = {"ns": "NS_ZIP", "xash-win32": "XASH_WIN32"}[target]
    env = dict(os.environ, WORK_DIR=str(work), **{f"{prefix}_URL": archive.as_uri(), f"{prefix}_SHA256": sha256})
    return subprocess.run(["bash", str(ROOT / "scripts/fetch.sh"), target], env=env, capture_output=True, text=True)


def test_good_archive(tmp_path):
    sha = make_zip(tmp_path / "ns.zip")
    result = fetch(tmp_path / "ns.zip", sha, tmp_path / "work")
    assert result.returncode == 0, result.stderr
    assert (tmp_path / "work/ns/liblist.gam").is_file()


def test_bad_checksum_fails(tmp_path):
    make_zip(tmp_path / "ns.zip")
    result = fetch(tmp_path / "ns.zip", "0" * 64, tmp_path / "work")
    assert result.returncode != 0
    assert "empreinte" in result.stderr
    assert not (tmp_path / "work/ns").exists()
    assert not list((tmp_path / "work").rglob("*.zip*"))


def test_retry_after_failure(tmp_path):
    sha = make_zip(tmp_path / "ns.zip")
    assert fetch(tmp_path / "ns.zip", "0" * 64, tmp_path / "work").returncode != 0
    result = fetch(tmp_path / "ns.zip", sha, tmp_path / "work")
    assert result.returncode == 0, result.stderr
    assert (tmp_path / "work/ns/liblist.gam").is_file()


def test_xash_win32_bad_checksum_fails(tmp_path):
    (tmp_path / "x.7z").write_bytes(b"autre version")
    result = fetch(tmp_path / "x.7z", "0" * 64, tmp_path / "work", target="xash-win32")
    assert result.returncode != 0
    assert "empreinte" in result.stderr
    assert not (tmp_path / "work/xash-official").exists()
