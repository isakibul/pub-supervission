import DepartmentMemberProfile from "@/components/departmentMemberProfile";

export const metadata = { title: "Supervisor Profile | PUBSupervise" };

export default async function ProfilePage({ params }) {
  const { id } = await params;
  return <DepartmentMemberProfile role="supervisor" id={id} />;
}
