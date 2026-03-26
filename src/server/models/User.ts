import mongoose, { Schema, Model } from 'mongoose'
import bcrypt from 'bcryptjs'
import type { IUser } from '@/types'

const SALT_ROUNDS = 12
const MAX_LOGIN_ATTEMPTS = 5
const LOCK_TIME = 2 * 60 * 60 * 1000 // 2 hours

const UserSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email format'],
    },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
      match: [/^[a-zA-Z0-9_-]+$/, 'Username can only contain letters, numbers, underscores, and hyphens'],
    },
    displayName: { type: String, required: true, trim: true, maxlength: 50 },
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ['admin', 'developer', 'viewer'], default: 'developer' },
    status: { type: String, enum: ['active', 'suspended', 'banned'], default: 'active' },
    avatar: { type: String, maxlength: 500 },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorSecret: { type: String, select: false },
    keycloakId: { type: String, sparse: true, unique: true },
    teams: [{ type: Schema.Types.ObjectId, ref: 'Team' }],
    lastLoginAt: Date,
    loginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_, ret) => {
        delete ret.passwordHash
        delete ret.twoFactorSecret
        delete ret.loginAttempts
        delete ret.lockUntil
        delete ret.__v
        return ret
      },
    },
  }
)

UserSchema.index({ email: 1 })
UserSchema.index({ username: 1 })
UserSchema.index({ keycloakId: 1 })
UserSchema.index({ status: 1 })

UserSchema.virtual('isLocked').get(function () {
  return !!(this.lockUntil && this.lockUntil > new Date())
})

UserSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  if (!this.passwordHash) return false
  return bcrypt.compare(candidatePassword, this.passwordHash)
}

UserSchema.methods.incrementLoginAttempts = async function (): Promise<void> {
  if (this.lockUntil && this.lockUntil < new Date()) {
    await this.updateOne({ $set: { loginAttempts: 1 }, $unset: { lockUntil: 1 } })
    return
  }
  const updates: Record<string, unknown> = { $inc: { loginAttempts: 1 } }
  if (this.loginAttempts + 1 >= MAX_LOGIN_ATTEMPTS && !this.isLocked) {
    updates.$set = { lockUntil: new Date(Date.now() + LOCK_TIME) }
  }
  await this.updateOne(updates)
}

UserSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash') || !this.passwordHash) return next()
  this.passwordHash = await bcrypt.hash(this.passwordHash, SALT_ROUNDS)
  next()
})

const User: Model<IUser> = mongoose.models.User ?? mongoose.model<IUser>('User', UserSchema)
export default User
