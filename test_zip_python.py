import zipfile
import io

def crc32(data):
    crc = 0xFFFFFFFF
    table = []
    for i in range(256):
        c = i
        for j in range(8):
            c = (0xEDB88320 ^ (c >> 1)) if (c & 1) else (c >> 1)
        table.append(c)
    for byte in data:
        crc = table[(crc ^ byte) & 0xFF] ^ (crc >> 8)
    return (crc ^ 0xFFFFFFFF) & 0xFFFFFFFF

def generate_zip(files):
    all_data = bytearray()
    
    local_headers = []
    
    for file_path, content in files:
        file_name = file_path.encode('utf-8')
        file_content = content.encode('utf-8')
        crc = crc32(file_content)
        file_size = len(file_content)
        
        local_headers.append({
            'offset': len(all_data),
            'name': file_path,
            'content': file_content
        })
        
        local_header = bytearray()
        local_header.extend(b'\x50\x4B\x03\x04')
        local_header.extend(b'\x14\x00')
        local_header.extend(b'\x00\x00')
        local_header.extend(b'\x00\x00')
        local_header.extend(b'\x00\x00')
        local_header.extend(b'\x00\x00')
        local_header.extend(crc.to_bytes(4, 'little'))
        local_header.extend(file_size.to_bytes(4, 'little'))
        local_header.extend(file_size.to_bytes(4, 'little'))
        local_header.extend(len(file_name).to_bytes(2, 'little'))
        local_header.extend(b'\x00\x00')
        
        all_data.extend(local_header)
        all_data.extend(file_name)
        all_data.extend(file_content)
    
    cd_offset = len(all_data)
    cd_size = 0
    
    for info in local_headers:
        file_name = info['name'].encode('utf-8')
        crc = crc32(info['content'])
        file_size = len(info['content'])
        header_len = 46 + len(file_name)
        cd_size += header_len
        
        central_header = bytearray()
        central_header.extend(b'\x50\x4B\x01\x02')
        central_header.extend(b'\x14\x00')
        central_header.extend(b'\x14\x00')
        central_header.extend(b'\x00\x00')
        central_header.extend(b'\x00\x00')
        central_header.extend(b'\x00\x00')
        central_header.extend(b'\x00\x00')
        central_header.extend(crc.to_bytes(4, 'little'))
        central_header.extend(file_size.to_bytes(4, 'little'))
        central_header.extend(file_size.to_bytes(4, 'little'))
        central_header.extend(len(file_name).to_bytes(2, 'little'))
        central_header.extend(b'\x00\x00')
        central_header.extend(b'\x00\x00')
        central_header.extend(b'\x00\x00')
        central_header.extend(b'\x00\x00')
        central_header.extend(b'\x00\x00')
        central_header.extend(b'\x00\x00')
        central_header.extend(info['offset'].to_bytes(4, 'little'))
        
        all_data.extend(central_header)
        all_data.extend(file_name)
    
    eocd = bytearray()
    eocd.extend(b'\x50\x4B\x05\x06')
    eocd.extend(b'\x00\x00')
    eocd.extend(b'\x00\x00')
    eocd.extend(len(local_headers).to_bytes(2, 'little'))
    eocd.extend(len(local_headers).to_bytes(2, 'little'))
    eocd.extend(cd_size.to_bytes(4, 'little'))
    eocd.extend(cd_offset.to_bytes(4, 'little'))
    eocd.extend(b'\x00\x00')
    
    all_data.extend(eocd)
    
    return bytes(all_data)

files = [
    ('README.md', '# Test Project\n\nThis is a test.'),
    ('src/main.py', 'print("Hello, World!")')
]

zip_data = generate_zip(files)

with open('test_output.zip', 'wb') as f:
    f.write(zip_data)

print("ZIP file generated: test_output.zip")

try:
    with zipfile.ZipFile(io.BytesIO(zip_data)) as zf:
        print("ZIP structure:")
        for name in zf.namelist():
            info = zf.getinfo(name)
            print(f"  - {name}: {info.file_size} bytes")
        
        print("\nFile contents:")
        for name in zf.namelist():
            content = zf.read(name).decode('utf-8')
            print(f"\n=== {name} ===")
            print(content)
    
    print("\nZIP file validation successful!")
except Exception as e:
    print(f"\nZIP file validation failed: {e}")