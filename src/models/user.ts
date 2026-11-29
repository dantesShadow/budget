import mongoose from "mongoose";

const UserSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  password: String,
  name: String,
});

UserSchema.index(
  { email: 1 },
  { unique: true, collation: { locale: "en", strength: 2 } },
);

const User = mongoose.models.User || mongoose.model("User", UserSchema);

export function findUserByEmail(email: string) {
  return User.findOne({ email }).collation({ locale: "en", strength: 2 });
}

export default User;
