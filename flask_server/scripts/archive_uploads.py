import os
import zipfile
import glob
import sys


def human_bytes(n: float) -> str:
    for unit in ['B','KB','MB','GB']:
        if n < 1024.0:
            return f"{n:.1f}{unit}"
        n /= 1024.0
    return f"{n:.1f}TB"


def main():
    base = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    uploads = os.path.join(base, 'uploads')
    out_zip = os.path.join(base, 'uploads_archive.zip')

    if not os.path.isdir(uploads):
        print('Uploads directory not found:', uploads)
        return 1

    files = [p for p in glob.glob(os.path.join(uploads, '*')) if os.path.isfile(p)]
    if not files:
        print('No files to archive in', uploads)
        return 0

    total_bytes = sum(os.path.getsize(p) for p in files)

    # Create zip
    with zipfile.ZipFile(out_zip, 'w', compression=zipfile.ZIP_DEFLATED) as z:
        for p in files:
            arcname = os.path.basename(p)
            z.write(p, arcname)

    # Delete originals
    deleted = 0
    for p in files:
        try:
            os.remove(p)
            deleted += 1
        except Exception as e:
            print('Failed to delete', p, '->', e)

    print(f'Archived {deleted} files into {out_zip} (freed {human_bytes(total_bytes)})')
    return 0


if __name__ == '__main__':
    sys.exit(main())
