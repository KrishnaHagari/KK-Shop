from PIL import Image
import os

image_path = "images/shirt.jpg"

image = Image.open(image_path)

image.save(
    "images/shirt_compressed.jpg",
    "JPEG",
    quality=20,
    optimize=True
)

original_size = os.path.getsize(image_path) / 1024
compressed_size = os.path.getsize("images/shirt_compressed.jpg") / 1024

print("Original Size:", round(original_size, 2), "KB")
print("Compressed Size:", round(compressed_size, 2), "KB")

import base64

with open("images/shirt_compressed.jpg", "rb") as image_file:
    image_base64 = base64.b64encode(image_file.read()).decode("utf-8")

image_data = "data:image/jpeg;base64," + image_base64

print("Base64 Conversion Successful!")
print("Image Data Size:", len(image_data))

import requests

response = requests.put(
    "http://127.0.0.1:5000/api/products/15/image",
    json={"image": image_data}
)

print("API Status:", response.status_code)
print("API Response:", response.json())