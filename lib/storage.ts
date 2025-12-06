import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';

// Create S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

export class StorageService {
  /**
   * Upload image to S3
   */
  static async uploadImage(
    file: Buffer,
    fileName: string,
    contentType: string,
    folder: string = 'book-images'
  ): Promise<string> {
    try {
      const key = `${folder}/${uuidv4()}-${fileName}`;
      
      const command = new PutObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME!,
        Key: key,
        Body: file,
        ContentType: contentType,
        ACL: 'public-read',
      });

      await s3Client.send(command);
      
      // Construct the public URL
      const region = process.env.AWS_REGION || 'us-east-1';
      const bucketName = process.env.AWS_BUCKET_NAME!;
      return `https://${bucketName}.s3.${region}.amazonaws.com/${key}`;
    } catch (error) {
      console.error('Error uploading image to S3:', error);
      throw new Error('Failed to upload image');
    }
  }

  /**
   * Upload file from FormData
   */
  static async uploadFileFromFormData(
    formData: FormData,
    fieldName: string,
    folder: string = 'book-images'
  ): Promise<string> {
    try {
      const file = formData.get(fieldName) as File;
      if (!file) {
        throw new Error('No file provided');
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const fileName = file.name;
      const contentType = file.type;

      return await this.uploadImage(buffer, fileName, contentType, folder);
    } catch (error) {
      console.error('Error uploading file from FormData:', error);
      throw error;
    }
  }

  /**
   * Delete image from S3
   */
  static async deleteImage(imageUrl: string): Promise<void> {
    try {
      const url = new URL(imageUrl);
      const key = url.pathname.substring(1); // Remove leading slash

      const command = new DeleteObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME!,
        Key: key,
      });

      await s3Client.send(command);
    } catch (error) {
      console.error('Error deleting image from S3:', error);
      throw new Error('Failed to delete image');
    }
  }

  /**
   * Generate presigned URL for direct upload (alternative approach)
   */
  static async generatePresignedUploadUrl(
    fileName: string,
    contentType: string,
    folder: string = 'book-images'
  ): Promise<{ uploadUrl: string; fileUrl: string }> {
    try {
      const key = `${folder}/${uuidv4()}-${fileName}`;
      
      const command = new PutObjectCommand({
        Bucket: process.env.AWS_BUCKET_NAME!,
        Key: key,
        ContentType: contentType,
      });

      const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 }); // 5 minutes
      const fileUrl = `https://${process.env.AWS_BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${key}`;

      return { uploadUrl, fileUrl };
    } catch (error) {
      console.error('Error generating presigned URL:', error);
      throw new Error('Failed to generate upload URL');
    }
  }

  /**
   * Validate image file
   */
  static validateImageFile(file: File): { valid: boolean; error?: string } {
    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

    if (file.size > maxSize) {
      return { valid: false, error: 'File size must be less than 10MB' };
    }

    if (!allowedTypes.includes(file.type)) {
      return { valid: false, error: 'File must be a JPEG, PNG, or WebP image' };
    }

    return { valid: true };
  }
}
