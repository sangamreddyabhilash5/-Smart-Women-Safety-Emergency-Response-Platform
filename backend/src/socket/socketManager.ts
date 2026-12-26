import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { GroupMember } from '../models/GroupMember';
import { User } from '../models/User';
import { isValidCoords } from '../utils/geo';

let io: Server | null = null;

interface SocketUser {
  id: string;
  role: 'user' | 'admin';
  fullName: string;
}

export function initSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl.split(',').map((s) => s.trim()),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        (socket.handshake.headers.authorization?.replace('Bearer ', '') ?? '');

      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const decoded = jwt.verify(token, env.jwtSecret) as { sub: string; role: 'user' | 'admin' };
      const user = await User.findById(decoded.sub).select('fullName role isActive');
      if (!user || !user.isActive) {
        return next(new Error('Invalid user account'));
      }

      socket.data.user = {
        id: user._id.toString(),
        role: user.role,
        fullName: user.fullName,
      } satisfies SocketUser;
      next();
    } catch {
      next(new Error('Socket authentication failed'));
    }
  });

  io.on('connection', async (socket: Socket) => {
    const user = socket.data.user as SocketUser;
    socket.join(`user:${user.id}`);

    if (user.role === 'admin') {
      socket.join('admins');
    }

    // Automatically join rooms for groups the user belongs to
    const memberships = await GroupMember.find({ userId: user.id }).select('groupId');
    for (const m of memberships) {
      socket.join(`group:${m.groupId.toString()}`);
    }

    socket.on('group:join', async (groupId: string) => {
      if (typeof groupId !== 'string') return;
      const member = await GroupMember.findOne({ groupId, userId: user.id });
      if (member) {
        socket.join(`group:${groupId}`);
      }
    });

    socket.on('group:leave', (groupId: string) => {
      if (typeof groupId === 'string') {
        socket.leave(`group:${groupId}`);
      }
    });

    // Live location broadcast strictly scoped to groups where user enabled sharing
    socket.on(
      'location:update',
      async (payload: { latitude: number; longitude: number; accuracy?: number; batteryLevel?: number }) => {
        if (!isValidCoords(payload?.latitude, payload?.longitude)) return;

        const dbUser = await User.findById(user.id).select('locationSharingEnabled');
        if (!dbUser?.locationSharingEnabled) return;

        const activeMemberships = await GroupMember.find({
          userId: user.id,
          shareLocation: true,
        }).select('groupId');

        const eventData = {
          userId: user.id,
          userName: user.fullName,
          latitude: payload.latitude,
          longitude: payload.longitude,
          accuracy: payload.accuracy,
          batteryLevel: payload.batteryLevel,
          updatedAt: new Date().toISOString(),
        };

        for (const m of activeMemberships) {
          io?.to(`group:${m.groupId.toString()}`).emit('location:member', {
            ...eventData,
            groupId: m.groupId.toString(),
          });
        }
      }
    );

    socket.on('disconnect', () => {
      // Room cleanup is handled automatically by Socket.IO
    });
  });

  return io;
}

export function getIO(): Server | null {
  return io;
}

export function emitToUser(userId: string, event: string, data: unknown): void {
  io?.to(`user:${userId}`).emit(event, data);
}

export function emitToGroup(groupId: string, event: string, data: unknown): void {
  io?.to(`group:${groupId}`).emit(event, data);
}

export function emitToAdmins(event: string, data: unknown): void {
  io?.to('admins').emit(event, data);
}
