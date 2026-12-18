import { NextRequest, NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import { siteConfig } from '@/config/site.config';
import { requireAuth } from '@/lib/auth-middleware';

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// POST /upload - Authenticated upload
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuth(request);
    if (auth.error) return auth.error;
    
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const positionId = formData.get('positionId') as string;
    const candidateId = formData.get('candidateId') as string;
    const documentType = formData.get('documentType') as string;

    if (!file || !positionId || !candidateId || !documentType) {
      console.error('Missing required fields');
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Validate file type and size
    const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf'];
    const maxSize = 10 * 1024 * 1024; // 10MB

    if (!allowedTypes.includes(file.type)) {
      console.error('Invalid file type:', file.type);
      return NextResponse.json(
        { success: false, error: 'Invalid file type. Allowed: JPEG, PNG, PDF' },
        { status: 400 }
      );
    }

    if (file.size > maxSize) {
      console.error('File too large:', file.size);
      return NextResponse.json(
        { success: false, error: 'File size exceeds 10MB limit' },
        { status: 400 }
      );
    }

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);


    // Upload to Cloudinary via stream
    const uploadResponse = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: `${siteConfig.storagePrefix}/uploads`,
          resource_type: 'auto',
          filename_override: `${documentType}_${Date.now()}`,
        },
        (error, result) => {
          if (error) {
            console.error('Cloudinary upload error:', error);
            reject(error);
          } else {
            resolve(result);
          }
        }
      );
      uploadStream.end(buffer);
    });

    const secureUrl = (uploadResponse as unknown as { secure_url: string }).secure_url;

    return NextResponse.json(
      {
        success: true,
        data: {
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          documentType,
          uploadedUrl: secureUrl,
          uploadedAt: new Date(),
        },
        message: 'File uploaded successfully',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error uploading file:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to upload file',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}

// GET /upload - List uploaded files for a candidate
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const candidateId = searchParams.get('candidateId');
    const positionId = searchParams.get('positionId');

    if (!candidateId || !positionId) {
      return NextResponse.json(
        { success: false, error: 'candidateId and positionId are required' },
        { status: 400 }
      );
    }

    // Fetch files from Cloudinary
    const result = await cloudinary.search
      .expression(`folder:${siteConfig.storagePrefix}/uploads/*`)
      .sort_by('created_at', 'desc')
      .max_results(50)
      .execute();

    interface CloudinaryResource {
      filename?: string;
      public_id: string;
      bytes: number;
      format: string;
      secure_url: string;
      created_at: string;
    }

    const filesData = (result.resources as CloudinaryResource[]).map((res: CloudinaryResource) => ({
      fileName: res.filename || res.public_id.split('/').pop(),
      fileSize: res.bytes,
      fileType: res.format,
      uploadedUrl: res.secure_url,
      uploadedAt: res.created_at,
    }));

    return NextResponse.json({
      success: true,
      data: filesData,
      message: filesData.length > 0 ? 'Files fetched successfully' : 'No files found',
    });
  } catch (error) {
    console.error('Error fetching files:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch files' },
      { status: 500 }
    );
  }
}
