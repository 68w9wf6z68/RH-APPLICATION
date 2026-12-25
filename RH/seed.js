const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const employeesData = [
    { matricule: 'EMP000', login: 'admin', name: 'Directeur RH', password: '123', role: 'ADMIN', department: 'Administration' },
    { matricule: 'EMP001', login: 'IT_Amine', name: 'Amine Tazi', password: '123', role: 'EMPLOYEE', department: 'Respo IT' },
    { matricule: 'EMP002', login: 'COORD_Youssef', name: 'Youssef Alaoui', password: '123', role: 'EMPLOYEE', department: 'Programme Coordinateur' },
    { matricule: 'DIR', login: 'ALI MERZOUG', name: 'M.MERZOUG', password: 'MERZOUG 2024', role: 'EMPLOYEE', department: 'Directeur de centre' },
    { matricule: 'EMP004', login: 'MEN_Fatima', name: 'Fatima Zahra', password: '123', role: 'EMPLOYEE', department: 'Femme de ménage' },
    { matricule: 'EMP005', login: 'MEN_Khadija', name: 'Khadija Idrissi', password: '123', role: 'EMPLOYEE', department: 'Femme de ménage' },
    { matricule: 'EMP006', login: 'MEN_Aicha', name: 'Aicha Nouri', password: '123', role: 'EMPLOYEE', department: 'Femme de ménage' },
    { matricule: 'EMP007', login: 'MEN_Naima', name: 'Naima Berrada', password: '123', role: 'EMPLOYEE', department: 'Femme de ménage' },
    { matricule: 'EMP008', login: 'COMPT_Rachid', name: 'Rachid El Fassi', password: '123', role: 'EMPLOYEE', department: 'Comptabilité' },
    { matricule: 'EMP009', login: 'MARK_Sara', name: 'Sara Mansour', password: '123', role: 'EMPLOYEE', department: 'Marketing' },
    { matricule: 'EMP010', login: 'SEC_Hassan', name: 'Hassan Chraibi', password: '123', role: 'EMPLOYEE', department: 'Sécurité' },
    { matricule: 'EMP011', login: 'PROF_Omar', name: 'Omar Naciri', password: '123', role: 'EMPLOYEE', department: 'Professeur d Anglais' },
    { matricule: 'EMP012', login: 'ASSIST_Leila', name: 'Leila Saidi', password: '123', role: 'EMPLOYEE', department: 'Assistante Administrative' },
    { matricule: 'EMP013', login: 'MAINT_Tariq', name: 'Tariq Joundi', password: '123', role: 'EMPLOYEE', department: 'Maintenance' },
    { matricule: 'EMP014', login: 'CONS_Meryem', name: 'Meryem Kettani', password: '123', role: 'EMPLOYEE', department: 'Conseillère Pédagogique' }
];

async function main() {
    console.log('⏳ Insertion des utilisateurs dans la base de données...');
    
    for (const emp of employeesData) {
        await prisma.user.upsert({
            where: { login: emp.login },
            update: {
                name: emp.name,
                password: emp.password,
                role: emp.role,
                department: emp.department
            },
            create: emp,
        });
    }

    console.log('✅ Tous les 14 employés + Admin ont été insérés avec succès !');
}

main()
    .catch((e) => {
        console.error('❌ Erreur Seed:', e);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });