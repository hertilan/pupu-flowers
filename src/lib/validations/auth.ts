import * as z from 'zod';

export const loginSchema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters.' }),
});

export type LoginValues = z.infer<typeof loginSchema>;

/** Personal user registration only — business uses /apply */
export const registerSchema = z.object({
  firstName: z.string().min(2, { message: 'First name must be at least 2 characters.' }),
  lastName: z.string().min(2, { message: 'Last name must be at least 2 characters.' }),
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  phone: z
    .string()
    .min(9, { message: 'Enter a valid phone number.' })
    .max(20, { message: 'Phone number is too long.' })
    .regex(/^[+]?[\d\s()-]+$/, { message: 'Enter a valid phone number.' }),
  password: z.string().min(6, { message: 'Password must be at least 6 characters.' }),
});

export type RegisterValues = z.infer<typeof registerSchema>;
