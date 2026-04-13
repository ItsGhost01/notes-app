import mongoose from 'mongoose';

const userSchema = mongoose.Schema({
fullName: {type: String },
email: {type: String },
password: {type: String },
createdOn: {type: Date, default: new Date().getTime() },
});

const User = new mongoose.model('User', userSchema);
export { User };
