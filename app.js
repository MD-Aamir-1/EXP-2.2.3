const express = require('express');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());

mongoose.connect('mongodb://127.0.0.1:27017/bankDB');

const accountSchema = new mongoose.Schema({
    name: String,
    balance: Number
});

const Account = mongoose.model('Account', accountSchema);

const logSchema = new mongoose.Schema({
    from: String,
    to: String,
    amount: Number,
    status: String,
    date: { type: Date, default: Date.now }
});

const TransactionLog = mongoose.model('TransactionLog', logSchema);

app.post('/transfer', async (req, res) => {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const { from, to, amount } = req.body;

        const sender = await Account.findOne({ name: from }).session(session);
        const receiver = await Account.findOne({ name: to }).session(session);

        if (!sender || !receiver) {
            throw new Error('Account not found');
        }

        if (sender.balance < amount) {
            throw new Error('Insufficient balance');
        }

        sender.balance -= amount;
        await sender.save({ session });

        if (amount > 5000) {
            throw new Error('Transaction limit exceeded');
        }

        receiver.balance += amount;
        await receiver.save({ session });

        await TransactionLog.create([{
            from, to, amount, status: 'SUCCESS'
        }], { session });

        await session.commitTransaction();
        session.endSession();

        res.json({ message: 'Transaction successful' });

    } catch (error) {
        await session.abortTransaction();
        session.endSession();

        await TransactionLog.create({
            from: req.body.from,
            to: req.body.to,
            amount: req.body.amount,
            status: 'FAILED'
        });

        res.status(400).json({ message: error.message });
    }
});

app.get('/balance/:name', async (req, res) => {
    const user = await Account.findOne({ name: req.params.name });
    res.json(user);
});

app.listen(3000, () => {
    console.log('Server running on http://localhost:3000');
});