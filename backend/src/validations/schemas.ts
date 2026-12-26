import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(100)
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must contain at least one number.');

const coordsSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().min(0).optional(),
  addressHint: z.string().max(200).optional(),
});

export const registerSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(120),
    phone: z.string().trim().min(7).max(25),
    password: passwordSchema,
    language: z.enum(['en', 'te', 'hi']).optional(),
    emergencyContact: z
      .object({
        name: z.string().trim().min(2).max(100),
        relationship: z.string().trim().min(2).max(60),
        phone: z.string().trim().min(7).max(25),
        email: z.string().trim().email().optional().or(z.literal('')),
      })
      .optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email(),
    password: z.string().min(1, 'Password is required.'),
  }),
});

export const verifyEmailSchema = z.object({
  body: z.object({
    email: z.string().trim().email(),
    otp: z.string().trim().length(6, 'OTP must be 6 digits.'),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email(),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    email: z.string().trim().email(),
    otp: z.string().trim().length(6),
    newPassword: passwordSchema,
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2).max(100).optional(),
    phone: z.string().trim().min(7).max(25).optional(),
    language: z.enum(['en', 'te', 'hi']).optional(),
    emergencyPhrase: z.string().trim().min(3).max(60).optional(),
    lowBatteryThreshold: z.number().min(5).max(50).optional(),
    locationSharingEnabled: z.boolean().optional(),
    saveLocationHistory: z.boolean().optional(),
  }),
});

export const fcmTokenSchema = z.object({
  body: z.object({
    token: z.string().trim().min(10).max(512),
  }),
});

export const batteryUpdateSchema = z.object({
  body: z.object({
    level: z.number().min(0).max(100),
    charging: z.boolean(),
    location: coordsSchema.optional(),
  }),
});

export const contactSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),
    relationship: z.string().trim().min(2).max(60),
    phone: z.string().trim().min(7).max(25),
    email: z.string().trim().email().optional().or(z.literal('')),
    isPrimary: z.boolean().optional(),
    permissions: z
      .object({
        receiveSOS: z.boolean().optional(),
        viewLiveLocation: z.boolean().optional(),
        receiveJourneyAlerts: z.boolean().optional(),
        receiveLowBatteryAlerts: z.boolean().optional(),
      })
      .optional(),
  }),
});

export const createGroupSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(80),
    description: z.string().trim().max(300).optional(),
    permissions: z
      .object({
        allowMemberLocationSharing: z.boolean().optional(),
        allowMemberSOSAlerts: z.boolean().optional(),
        requireAdminApproval: z.boolean().optional(),
      })
      .optional(),
  }),
});

export const joinGroupSchema = z.object({
  body: z.object({
    inviteCode: z.string().trim().min(4).max(20),
  }),
});

export const locationUpdateSchema = z.object({
  body: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    accuracy: z.number().min(0).optional(),
    speed: z.number().min(0).optional(),
    heading: z.number().min(0).max(360).optional(),
    batteryLevel: z.number().min(0).max(100).optional(),
    source: z.enum(['gps', 'manual', 'offline-sync']).optional(),
  }),
});

export const createSosSchema = z.object({
  body: z.object({
    clientEventId: z.string().trim().max(100).optional(),
    triggerType: z.enum(['manual', 'voice', 'offline-sync', 'low-battery']).optional(),
    message: z.string().trim().max(500).optional(),
    location: coordsSchema.optional(),
    batteryLevel: z.number().min(0).max(100).optional(),
    triggeredAt: z.string().datetime().optional(),
  }),
});

export const syncSosSchema = z.object({
  body: z.object({
    events: z
      .array(
        z.object({
          clientEventId: z.string().trim().min(4).max(100),
          triggerType: z.enum(['manual', 'voice', 'offline-sync', 'low-battery']).optional(),
          message: z.string().trim().max(500).optional(),
          location: coordsSchema.optional(),
          batteryLevel: z.number().min(0).max(100).optional(),
          triggeredAt: z.string().optional(),
        })
      )
      .min(1)
      .max(50),
  }),
});

export const updateSosStatusSchema = z.object({
  body: z.object({
    status: z.enum(['acknowledged', 'resolved', 'cancelled']),
    note: z.string().trim().max(300).optional(),
  }),
});

export const createJourneySchema = z.object({
  body: z.object({
    title: z.string().trim().min(2).max(100),
    origin: z
      .object({
        label: z.string().max(200).optional(),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
      })
      .optional(),
    destination: z.object({
      label: z.string().trim().min(2).max(200),
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    }),
    expectedArrivalAt: z.string(),
    checkInIntervalMinutes: z.number().min(5).max(120).optional(),
    shareWithTrustedContacts: z.boolean().optional(),
    sharedGroupIds: z.array(z.string()).optional(),
    notes: z.string().max(400).optional(),
  }),
});

export const aiChatSchema = z.object({
  body: z.object({
    message: z.string().trim().min(1).max(1500),
    language: z.enum(['en', 'te', 'hi']).optional(),
  }),
});

export const qrUpdateSchema = z.object({
  body: z.object({
    displayName: z.string().trim().min(2).max(100),
    bloodGroup: z.string().trim().max(10).optional(),
    medicalNotes: z.string().trim().max(300).optional(),
    emergencyInstructions: z.string().trim().max(400).optional(),
    selectedContactIds: z.array(z.string()).optional(),
    showPhone: z.boolean().optional(),
    isActive: z.boolean().optional(),
  }),
});
