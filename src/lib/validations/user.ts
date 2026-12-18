import * as z from 'zod';

export const userFormSchema = z.object({
  name: z.string().min(2, { message: 'Name is required' }),
  email: z.string().email({ message: 'Valid email is required' }),
  phone: z.string().optional().or(z.literal('')),
  password: z.string().optional().refine((val) => !val || val.length >= 6, {
    message: 'Password must be at least 6 characters if provided',
  }),
  role: z.enum(['ADMIN', 'USER']),
  isVerified: z.boolean().default(false),
  isActive: z.boolean().default(true),
  mfaEnabled: z.boolean().default(false),
});

export type UserFormValues = z.infer<typeof userFormSchema>;
