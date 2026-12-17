import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { Notification } from '../models/index.js';
import { notificationStreamManager } from '../services/notificationStreamManager.js';

const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  unreadOnly: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .optional()
    .transform((value) => value === true || value === 'true'),
});

function formatNotification(doc: {
  _id: unknown;
  userId: unknown;
  type: string;
  subject: string;
  body: string;
  issueId?: unknown;
  isRead: boolean;
  readAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}) {
  return {
    id: String(doc._id),
    userId: String(doc.userId),
    type: doc.type,
    subject: doc.subject,
    body: doc.body,
    issueId: doc.issueId ? String(doc.issueId) : null,
    isRead: doc.isRead,
    readAt: doc.readAt ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

/**
 * Creates the /api/v1/notifications router.
 */
export function createNotificationsRouter(): Router {
  const router = Router();

  router.use(authenticate);

  /**
   * GET /api/v1/notifications/stream
   * Opens an authenticated Server-Sent Events stream for the current user's notifications.
   */
  router.get('/stream', (req, res) => {
    notificationStreamManager.addClient(req.user!.id, req, res);
  });

  /**
   * GET /api/v1/notifications
   * Lists the authenticated user's notifications with pagination and optional unreadOnly filter.
   */
  router.get('/', async (req, res, next) => {
    try {
      const parsed = listNotificationsQuerySchema.safeParse(req.query);
      if (!parsed.success) {
        const details = parsed.error.issues
          .map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`)
          .join('; ');
        next(new AppError(`Validation error: ${details}`, 400));
        return;
      }

      const { page, limit, unreadOnly } = parsed.data;
      const skip = (page - 1) * limit;

      const filter: Record<string, unknown> = { userId: req.user!.id };
      if (unreadOnly) {
        filter.isRead = false;
      }

      const [notifications, total, unreadCount] = await Promise.all([
        Notification.find(filter)
          .sort({ createdAt: -1, _id: -1 })
          .skip(skip)
          .limit(limit),
        Notification.countDocuments(filter),
        Notification.countDocuments({ userId: req.user!.id, isRead: false }),
      ]);

      res.status(200).json({
        status: 'ok',
        data: {
          notifications: notifications.map(formatNotification),
          unreadCount,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * PATCH /api/v1/notifications/read-all
   * Marks all unread notifications belonging to the authenticated user as read.
   */
  router.patch('/read-all', async (req, res, next) => {
    try {
      const result = await Notification.updateMany(
        { userId: req.user!.id, isRead: false },
        { $set: { isRead: true, readAt: new Date() } },
      );

      res.status(200).json({
        status: 'ok',
        data: {
          updatedCount: result.modifiedCount,
          unreadCount: 0,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  /**
   * PATCH /api/v1/notifications/:id/read
   * Marks a single notification owned by the authenticated user as read.
   */
  router.patch('/:id/read', async (req, res, next) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        next(new AppError('Invalid notification ID', 400));
        return;
      }

      const notification = await Notification.findById(req.params.id);
      if (!notification) {
        next(new AppError('Notification not found', 404));
        return;
      }

      if (String(notification.userId) !== req.user!.id) {
        next(
          new AppError(
            'Forbidden: you can only modify your own notifications',
            403,
          ),
        );
        return;
      }

      if (!notification.isRead) {
        notification.isRead = true;
        notification.readAt = new Date();
        await notification.save();
      }

      const unreadCount = await Notification.countDocuments({
        userId: req.user!.id,
        isRead: false,
      });

      res.status(200).json({
        status: 'ok',
        data: {
          notification: formatNotification(notification),
          unreadCount,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
