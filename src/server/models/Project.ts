import mongoose, { Schema, Model } from 'mongoose'
import type { IProject } from '@/types'

const ProjectSchema = new Schema<IProject>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9-]+$/, 'Invalid slug format'],
    },
    description: { type: String, trim: true, maxlength: 1000 },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team', required: true },
    status: {
      type: String,
      enum: ['active', 'archived', 'completed', 'on_hold'],
      default: 'active',
    },
    members: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    tags: [{ type: String, trim: true, maxlength: 30 }],
  },
  {
    timestamps: true,
    toJSON: { transform: (_, ret) => { delete ret.__v; return ret } },
  }
)

ProjectSchema.index({ teamId: 1 })
ProjectSchema.index({ teamId: 1, slug: 1 }, { unique: true })
ProjectSchema.index({ status: 1 })

const Project: Model<IProject> =
  mongoose.models.Project ?? mongoose.model<IProject>('Project', ProjectSchema)
export default Project
