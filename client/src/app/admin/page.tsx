"use client";

import { useAdminRole } from "@/features/admin/AdminRoleContext";
import AdminDashboard from "@/features/admin/dashboard/AdminDashboard";
import ManagerDashboard from "@/features/admin/dashboard/ManagerDashboard";
import SellerDashboard from "@/features/admin/dashboard/SellerDashboard";
import TechnicianDashboard from "@/features/admin/dashboard/TechnicianDashboard";

// L'accueil du back-office : un tableau de bord par métier (04/12). Chaque compte voit d'abord son travail du jour ;
// seul l'admin a les chiffres de tout le magasin.
export default function DashboardPage() {
  const role = useAdminRole();
  if (role === "seller") return <SellerDashboard />;
  if (role === "order_manager" || role === "store_manager") return <ManagerDashboard />;
  if (role === "technician") return <TechnicianDashboard />;
  return <AdminDashboard />;
}
