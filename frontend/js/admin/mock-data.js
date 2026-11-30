
const workers = [
    {
        id: 1,
        full_name: "أحمد محمد",
        phone: "01012345678",
        email: "ahmed@example.com",
        category: "سباك",
        location: "القاهرة",
        experience_years: 5,
        approval_status: "pending",
        admin_note: ""
    },
    {
        id: 2,
        full_name: "محمد علي",
        phone: "01112345678",
        email: "mohamed@example.com",
        category: "كهربائي",
        location: "الجيزة",
        experience_years: 3,
        approval_status: "approved",
        admin_note: "تمت الموافقة على الطلب"
    },
    {
        id: 3,
        full_name: "محمود حسن",
        phone: "01212345678",
        email: "mahmoud@example.com",
        category: "نجار",
        location: "القليوبية",
        experience_years: 7,
        approval_status: "rejected",
        admin_note: "البيانات تحتاج إلى مراجعة"
    }
];

const statusLabels = {
    pending: "معلق",
    approved: "مقبول",
    rejected: "مرفوض"
};
