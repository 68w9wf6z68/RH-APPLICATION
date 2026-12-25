const express = require('express');
const cors = require('cors');
// Mse7na app.use(cors()) li kant hna
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const app = express();
const JWT_SECRET = 'amideast_secret_key_2026';

app.use(cors()); // Hna blassetha s7i7a 100%
app.use(express.json());

const checkAdminRole = (role, login) => 
    role === 'ADMIN' || role === 'hr' || role === 'Administration' || login === 'admin';

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ error: "Token manquant" });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: "Token invalide" });
        req.user = user;
        next();
    });
};

// 0. RESET API (تصفير قاعدة البيانات بالكامل للتقديم)
app.post('/api/reset', async (req, res) => {
    try {
        await prisma.leaveRequest.deleteMany({});
        await prisma.documentRequest.deleteMany({});
        await prisma.employeeDocument.deleteMany({});
        await prisma.message.deleteMany({});
        await prisma.event.deleteMany({});
        await prisma.receipt.deleteMany({});
        await prisma.meeting.deleteMany({});
        await prisma.user.updateMany({ data: { leaveBalance: 30 } });
        res.json({ message: "Base de données réinitialisée avec succès (Solde = 30 jrs) !" });
    } catch (error) {
        res.status(500).json({ error: "Erreur réinitialisation DB" });
    }
});

// 1. LOGIN
app.post('/api/auth/login', async (req, res) => {
    const { login, password } = req.body;
    try {
        const user = await prisma.user.findUnique({ where: { login } });
        if (!user || user.password !== password) {
            return res.status(400).json({ error: "Identifiant ou mot de passe incorrect" });
        }

        const token = jwt.sign(
            { id: user.id, login: user.login, role: user.role, name: user.name, department: user.department },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            token,
            user: {
                id: user.id,
                matricule: user.matricule,
                login: user.login,
                name: user.name,
                role: user.role,
                department: user.department,
                status: user.status,
                leaveBalance: user.leaveBalance
            }
        });
    } catch (error) {
        res.status(500).json({ error: "Erreur serveur" });
    }
});

// 2. AUTH ME
app.get('/api/auth/me', authenticateToken, async (req, res) => {
    try {
        const user = await prisma.user.findUnique({
            where: { id: parseInt(req.user.id, 10) },
            select: { id: true, matricule: true, login: true, name: true, role: true, department: true, status: true, leaveBalance: true }
        });
        if (!user) return res.status(404).json({ error: "Utilisateur introuvable" });
        res.json(user);
    } catch (error) {
        res.status(500).json({ error: "Erreur serveur" });
    }
});

// 3. USERS
app.get('/api/users', authenticateToken, async (req, res) => {
    try {
        const users = await prisma.user.findMany({
            select: { id: true, matricule: true, login: true, name: true, role: true, department: true, status: true, leaveBalance: true }
        });
        res.json(users);
    } catch (error) {
        res.status(500).json({ error: "Erreur chargement utilisateurs" });
    }
});

// 4. MESSAGES
app.get('/api/messages/:otherUserId', authenticateToken, async (req, res) => {
    const otherUserId = parseInt(req.params.otherUserId, 10);
    const currentUserId = parseInt(req.user.id, 10);
    if (isNaN(otherUserId)) return res.json([]);

    try {
        const messages = await prisma.message.findMany({
            where: {
                OR: [
                    { senderId: currentUserId, receiverId: otherUserId },
                    { senderId: otherUserId, receiverId: currentUserId }
                ]
            },
            orderBy: { createdAt: 'asc' }
        });
        res.json(messages);
    } catch (error) {
        res.status(500).json({ error: "Erreur chargement messages" });
    }
});

app.post('/api/messages', authenticateToken, async (req, res) => {
    const { receiverId, text } = req.body;
    const targetReceiverId = parseInt(receiverId, 10);
    const currentUserId = parseInt(req.user.id, 10);

    if (isNaN(targetReceiverId) || !text) return res.status(400).json({ error: "Données invalides" });

    try {
        const newMsg = await prisma.message.create({
            data: { senderId: currentUserId, receiverId: targetReceiverId, text }
        });
        res.json(newMsg);
    } catch (error) {
        res.status(500).json({ error: "Erreur envoi message" });
    }
});

// 5. DOCUMENTS
app.get('/api/documents', authenticateToken, async (req, res) => {
    try {
        const docs = checkAdminRole(req.user.role, req.user.login)
            ? await prisma.employeeDocument.findMany({ include: { user: true }, orderBy: { createdAt: 'desc' } })
            : await prisma.employeeDocument.findMany({ where: { userId: parseInt(req.user.id, 10) }, orderBy: { createdAt: 'desc' } });
        res.json(docs);
    } catch (error) {
        res.status(500).json({ error: "Erreur chargement documents" });
    }
});

app.post('/api/documents', authenticateToken, async (req, res) => {
    const { userId, title, type, fileUrl, requestId } = req.body;
    const targetUserId = parseInt(userId, 10);

    if (isNaN(targetUserId) || !title || !fileUrl) {
        return res.status(400).json({ error: "Paramètres manquants" });
    }

    try {
        const newDoc = await prisma.employeeDocument.create({
            data: { userId: targetUserId, title, type: type || 'Fiche de paie', fileUrl }
        });

        if (requestId) {
            await prisma.documentRequest.update({
                where: { id: parseInt(requestId, 10) },
                data: { status: 'Traité' }
            });
        }

        res.json(newDoc);
    } catch (error) {
        res.status(500).json({ error: "Erreur enregistrement document" });
    }
});

// 6. DEMANDES DOCS
app.get('/api/requests', authenticateToken, async (req, res) => {
    try {
        const requests = checkAdminRole(req.user.role, req.user.login)
            ? await prisma.documentRequest.findMany({ include: { user: true }, orderBy: { createdAt: 'desc' } }) 
            : await prisma.documentRequest.findMany({ where: { userId: parseInt(req.user.id, 10) }, orderBy: { createdAt: 'desc' } });
        res.json(requests);
    } catch (error) {
        res.status(500).json({ error: "Erreur chargement demandes" });
    }
});

app.post('/api/requests', authenticateToken, async (req, res) => {
    const { type } = req.body;
    try {
        const newReq = await prisma.documentRequest.create({
            data: { type, status: 'En attente', userId: parseInt(req.user.id, 10) }
        });
        res.json(newReq);
    } catch (error) {
        res.status(500).json({ error: "Erreur enregistrement demande" });
    }
});

app.put('/api/requests/:id', authenticateToken, async (req, res) => {
    const requestId = parseInt(req.params.id, 10);
    const { status } = req.body;
    try {
        const updated = await prisma.documentRequest.update({
            where: { id: requestId },
            data: { status: status || 'Traité' }
        });
        res.json(updated);
    } catch(e) { res.status(500).json({ error: "Erreur mise à jour" }); }
});

// 7. CONGÉS (MISE À JOUR DE DÉDUCTION DB & SYNCHRONISATION)
app.get('/api/leaves', authenticateToken, async (req, res) => {
    try {
        const leaves = checkAdminRole(req.user.role, req.user.login)
            ? await prisma.leaveRequest.findMany({ include: { user: true }, orderBy: { createdAt: 'desc' } })
            : await prisma.leaveRequest.findMany({ where: { userId: parseInt(req.user.id, 10) }, include: { user: true }, orderBy: { createdAt: 'desc' } });
        res.json(leaves);
    } catch (error) {
        res.status(500).json({ error: "Erreur chargement congés" });
    }
});

app.post('/api/leaves', authenticateToken, async (req, res) => {
    const { startDate, endDate, days, reason, type } = req.body;
    try {
        const newLeave = await prisma.leaveRequest.create({
            data: {
                userId: parseInt(req.user.id, 10),
                startDate,
                endDate,
                days: parseInt(days, 10) || 1,
                reason: reason || 'Congé annuel',
                type: type || 'Payé',
                status: 'En attente'
            },
            include: { user: true }
        });
        res.json(newLeave);
    } catch (error) {
        res.status(500).json({ error: "Erreur création demande congé" });
    }
});

app.put('/api/leaves/:id', authenticateToken, async (req, res) => {
    const leaveId = parseInt(req.params.id, 10);
    const { status } = req.body;

    if (!checkAdminRole(req.user.role, req.user.login)) {
        return res.status(403).json({ error: "Non autorisé" });
    }

    try {
        const currentLeave = await prisma.leaveRequest.findUnique({ where: { id: leaveId } });
        if (!currentLeave) return res.status(404).json({ error: "Demande introuvable" });

        const updatedLeave = await prisma.leaveRequest.update({
            where: { id: leaveId },
            data: { status }
        });

        // Déduction automatique du solde si validé
        if (status === 'Approuvé' && currentLeave.status !== 'Approuvé') {
            await prisma.user.update({
                where: { id: updatedLeave.userId },
                data: { leaveBalance: { decrement: updatedLeave.days } }
            });
        }

        const fullUpdatedLeave = await prisma.leaveRequest.findUnique({
            where: { id: leaveId },
            include: { user: true }
        });

        res.json(fullUpdatedLeave);
    } catch (error) {
        res.status(500).json({ error: "Erreur mise à jour congé" });
    }
});

// 8. RÉUNIONS
app.get('/api/meetings', authenticateToken, async (req, res) => {
    try {
        const meetings = await prisma.meeting.findMany({ orderBy: { createdAt: 'desc' } });
        res.json(meetings);
    } catch (error) {
        res.status(500).json({ error: "Erreur chargement réunions" });
    }
});

app.post('/api/meetings', authenticateToken, async (req, res) => {
    const { title, date, invitees } = req.body;
    try {
        const newMeeting = await prisma.meeting.create({
            data: { title, date, invitees: JSON.stringify(invitees) }
        });
        res.json(newMeeting);
    } catch (error) {
        res.status(500).json({ error: "Erreur création réunion" });
    }
});

// 9. ÉVÉNEMENTS
app.get('/api/events', async (req, res) => {
    try {
        const events = await prisma.event.findMany({ orderBy: { id: 'desc' } });
        res.json(events);
    } catch (error) {
        res.status(500).json({ error: "Erreur chargement événements" });
    }
});

app.post('/api/events', authenticateToken, async (req, res) => {
    const { name, date, details, total } = req.body;
    try {
        const newEvent = await prisma.event.create({
            data: { name, date, details, total: String(total) }
        });
        res.json(newEvent);
    } catch (error) {
        res.status(500).json({ error: "Erreur enregistrement événement" });
    }
});

// 10. REÇUS
app.get('/api/receipts', async (req, res) => {
    try {
        const receipts = await prisma.receipt.findMany({ orderBy: { id: 'desc' } });
        res.json(receipts);
    } catch (error) {
        res.status(500).json({ error: "Erreur chargement reçus" });
    }
});

app.post('/api/receipts', authenticateToken, async (req, res) => {
    const { num, fournisseur, desc, montant, fileUrl } = req.body;
    try {
        const newReceipt = await prisma.receipt.create({
            data: { num, fournisseur, desc, montant: String(montant), fileUrl }
        });
        res.json(newReceipt);
    } catch (error) {
        res.status(500).json({ error: "Erreur enregistrement reçu" });
    }
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 Serveur HRMS mdemari f: http://localhost:${PORT}`);
});