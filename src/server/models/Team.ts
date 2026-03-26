import mongoose, { Schema, Model } from 'mongoose'
import type { ITeam } from '@/types'

const TeamMemberSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['owner', 'admin', 'developer', 'viewer'], default: 'developer' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
)

const TeamSchema = new Schema<ITeam>(
  {
    name: { type: String, required: true, trim: true, maxlength: 50 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens'],
    },
    description: { type: String, trim: true, maxlength: 500 },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    members: [TeamMemberSchema],
    projects: [{ type: Schema.Types.ObjectId, ref: 'Project' }],
  },
  {
    timestamps: true,
    toJSON: { transform: (_, ret) => { delete ret.__v; return ret } },
  }
)

TeamSchema.index({ slug: 1 })
TeamSchema.index({ ownerId: 1 })
TeamSchema.index({ 'members.userId': 1 })

const Team: Model<ITeam> = mongoose.models.Team ?? mongoose.model<ITeam>('Team', TeamSchema)
export default Team
