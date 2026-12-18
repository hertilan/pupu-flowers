import { NextRequest } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import { requireAdmin } from '@/lib/auth-middleware';
import { json, shopError, ShopError } from '@/lib/flowers/http';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin(request);
    if (auth.error) return auth.error;

    const cloudName = process.env.CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      throw new ShopError('Cloudinary image upload is not configured.', 503);
    }

    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      throw new ShopError('Image file is required.', 400);
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      throw new ShopError('Only JPEG, PNG, and WebP images are allowed.', 400);
    }
    if (file.size > MAX_SIZE_BYTES) {
      throw new ShopError('Image must be 5 MB or smaller.', 400);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await new Promise<{ secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: 'pupuflowers', resource_type: 'image' },
        (err, result) => {
          if (err || !result?.secure_url) reject(err || new Error('Upload failed'));
          else resolve({ secure_url: result.secure_url });
        },
      );
      stream.end(buffer);
    });

    return json({ url: uploaded.secure_url }, 201);
  } catch (error) {
    return shopError(error);
  }
}
