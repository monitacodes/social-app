import mongoose from 'mongoose'

// A user is a person on the platform. There is no login and no password —
// a request says who is acting by sending this document's _id.
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'A name is required'],
      trim: true,
      minlength: [3, 'A name must be at least 3 characters long'],
      maxlength: [50, 'A name must be at most 50 characters long']
    },
    email: {
      type: String,
      required: [true, 'An email address is required'],
      // Stored lowercase and trimmed so that "Ada@Example.com " and
      // "ada@example.com" cannot both be registered as separate users.
      lowercase: true,
      trim: true,
      unique: true,
      match: [/^\S+@\S+\.\S+$/, 'That does not look like a valid email address']
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [200, 'A bio must be at most 200 characters long'],
      default: ''
    }
  },
  // Mongoose maintains createdAt and updatedAt for us, which is what the
  // "newest first" sort options in the controllers order by.
  { timestamps: true }
)

const User = mongoose.model('User', userSchema)

export default User
