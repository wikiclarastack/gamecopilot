import mongoose, { Schema, Model } from 'mongoose'
import type { IUpdateLog, IAuditLog } from '@/types'

// ─── Update Log ───────────────────────────────────────────────────────────────

const UpdateLogSchema = new Schema<IUpdateLog>(
  {
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    content: { type: String, required: true, maxlength: 10000 },
    type: {
      type: String,
      enum: ['patch', 'progress', 'release', 'announcement'],
      required: true,
    },
    version: { type: String, trim: true, maxlength: 20 },
  },
  {
    timestamps: true,
    toJSON: { transform: (_, ret) => { delete ret.__v; return ret } },
  }
)

UpdateLogSchema.index({ projectId: 1, createdAt: -1 })
UpdateLogSchema.index({ authorId: 1 })

// ─── Audit Log ────────────────────────────────────────────────────────────────

const AuditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true, maxlength: 100 },
    resource: { type: String, required: true, maxlength: 50 },
    resourceId: { type: String, maxlength: 100 },
    metadata: { type: Schema.Types.Mixed },
    ip: { type: String, required: true, maxlength: 45 },
    userAgent: { type: String, maxlength: 500 },
  },
  {
    timestamps: true,
    toJSON: { transform: (_, ret) => { delete ret.__v; return ret } },
  }
)

AuditLogSchema.index({ actorId: 1, createdAt: -1 })
AuditLogSchema.index({ action: 1 })
AuditLogSchema.index({ createdAt: -1 })
// Auto-delete audit logs after 1 year
AuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 })

export const UpdateLog: Model<IUpdateLog> =
  mongoose.models.UpdateLog ?? mongoose.model<IUpdateLog>('UpdateLog', UpdateLogSchema)

export const AuditLog: Model<IAuditLog> =
  mongoose.models.AuditLog ?? mongoose.model<IAuditLog>('AuditLog', AuditLogSchema)
