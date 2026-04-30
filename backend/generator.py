import os
import tarfile
import shutil
import re
from dateutil.parser import parse
from dateutil.parser._parser import ParserError

def guess_timestamp_format(date_str):
    # Splunk Eventgen token replacement uses strptime formats
    
    # Common formats mapping
    # Note: Eventgen requires a capturing group to define the substring that will be replaced.
    formats = [
        (r"(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3})", "%Y-%m-%d %H:%M:%S.%f"),
        (r"(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})", "%Y-%m-%d %H:%M:%S"),
        (r"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)", "%Y-%m-%dT%H:%M:%SZ"),
        (r"(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z)", "%Y-%m-%dT%H:%M:%S.%fZ"),
        (r"(\d{2}/\d{2}/\d{4} \d{2}:\d{2}:\d{2})", "%m/%d/%Y %H:%M:%S"),
        (r"(\d{4}/\d{2}/\d{2} \d{2}:\d{2}:\d{2})", "%Y/%m/%d %H:%M:%S"),
        (r"((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\s+\d{2}:\d{2}:\d{2})", "%b %d %H:%M:%S")
    ]
    for regex, fmt in formats:
        if re.search(regex, date_str):
            return regex, fmt
            
    return None, None

def detect_timestamp(csv_path, has_header):
    with open(csv_path, 'r') as f:
        if has_header:
            f.readline() # Skip header
        for _ in range(5):
            line = f.readline().strip()
            if not line:
                break
            cols = line.split(',')
            for i, col in enumerate(cols):
                col = col.strip('"\' ')
                regex, fmt = guess_timestamp_format(col)
                if regex and fmt:
                    return i, regex, fmt
    
    # Fallback heuristic
    return None, r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}", "%Y-%m-%d %H:%M:%S"


def generate_splunk_app(csv_path, app_name, index, sourcetype, source, has_header, custom_regex=None, custom_format=None, time_multiple="1"):
    base_dir = f"generated_apps/{app_name}"
    
    # Clean up previous generation if exists
    if os.path.exists(base_dir):
        shutil.rmtree(base_dir)
        
    os.makedirs(f"{base_dir}/default", exist_ok=True)
    os.makedirs(f"{base_dir}/samples", exist_ok=True)
    
    filename = os.path.basename(csv_path)
    dest_csv = f"{base_dir}/samples/{filename}"
    
    # Handle CSV copying and header insertion
    with open(csv_path, 'r') as src:
        first_line = src.readline()
        # To avoid reading the header as data if has_header is False but it's actually data,
        # wait, the current logic relies on writing first_line in the destination.
        # Let's read all lines.
        src.seek(0)
        if has_header:
            src.readline() # Skip the header
        data_lines = src.readlines()

    # Use custom regex/format if provided, else detect timestamp
    if custom_regex and custom_format:
        token_regex = custom_regex
        time_format = custom_format
    else:
        col_idx, token_regex, time_format = detect_timestamp(csv_path, has_header)

    # Detect if data is reverse chronological and reverse it
    if token_regex and time_format:
        import re
        from datetime import datetime
        regex = re.compile(token_regex)
        
        def extract_time(lines, rev=False):
            it = reversed(lines) if rev else lines
            for line in it:
                m = regex.search(line)
                if m:
                    try:
                        return datetime.strptime(m.group(0), time_format)
                    except ValueError:
                        pass
            return None
            
        first_time = extract_time(data_lines, False)
        last_time = extract_time(data_lines, True)
        
        if first_time and last_time and first_time > last_time:
            data_lines.reverse()
            # Ensure all lines end with a newline after reversing
            for i in range(len(data_lines)):
                if not data_lines[i].endswith('\n'):
                    data_lines[i] += '\n'

    with open(dest_csv, 'w') as dst:
        num_cols = len(first_line.split(','))
        
        if num_cols == 1:
            dst.write("_raw\n")
        else:
            if has_header:
                headers = first_line.strip().split(',')
            else:
                headers = [f"col{i}" for i in range(1, num_cols+1)]
                
            clean_headers = [h.strip('"').strip("'") for h in headers]
            if "_raw" not in clean_headers:
                headers[-1] = "_raw"
            else:
                idx = clean_headers.index("_raw")
                headers[idx] = "_raw"
            dst.write(",".join(headers) + "\n")
                
        for line in data_lines:
            dst.write(line)
        
    # Generate app.conf
    app_conf = f"""[install]
is_configured = 0

[ui]
is_visible = 1
label = {app_name}

[launcher]
author = Eventgen Web App
description = Auto-generated Eventgen App for {filename}
version = 1.0.0
"""
    with open(f"{base_dir}/default/app.conf", 'w') as f:
        f.write(app_conf)
        
    # Generate eventgen.conf
    eventgen_conf = f"""[{filename}]
mode = replay
sampletype = csv
timeMultiple = {time_multiple}
backfill = -1m
backfillSearch = index={index} sourcetype={sourcetype}

index = {index}
sourcetype = {sourcetype}
source = {source}

token.0.token = {token_regex}
token.0.replacementType = timestamp
token.0.replacement = {time_format}
"""
    with open(f"{base_dir}/default/eventgen.conf", 'w') as f:
        f.write(eventgen_conf)

    # Generate metadata/default.meta to export globally
    os.makedirs(f"{base_dir}/metadata", exist_ok=True)
    meta_content = """[]
access = read : [ * ], write : [ admin ]
export = system
"""
    with open(f"{base_dir}/metadata/local.meta", 'w') as f:
        f.write(meta_content)
        
    # Create the tar.gz package
    os.makedirs("generated_apps", exist_ok=True)
    tgz_filename = f"{app_name}.tgz"
    tgz_path = f"generated_apps/{tgz_filename}"
    
    with tarfile.open(tgz_path, "w:gz") as tar:
        tar.add(base_dir, arcname=app_name)
        
    return tgz_path
