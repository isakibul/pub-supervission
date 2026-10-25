import ChatInbox from "@/components/chatInbox";
import ProposalList from "@/components/proposalList";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { dashboardForRole } from "@/lib/roles";

export const metadata = { title: "Supervisor Dashboard | Synoria" };

export default async function SupervisorDashboard() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/");
  if (session.user.role !== "supervisor") redirect(dashboardForRole(session.user.role));
  const supervisor = session.user;
  return (
    <><section className="min-w-0"><div className="mx-auto max-w-[1240px] px-[5%] pt-[45px] pb-6 max-[760px]:pt-7"><div className="mb-[34px] flex items-center justify-between gap-5 max-[760px]:items-start max-[760px]:gap-2.5 [&_h1]:mt-[13px] [&_h1]:mb-2.5 [&_h1]:text-[clamp(24px,2.5vw,32px)] [&_h1]:leading-[1.3] [&_h1]:font-semibold [&_h1]:tracking-[-1px] [&_h1]:text-foreground [&_p]:m-0 [&_p]:text-sm [&_p]:leading-[1.8] [&_p]:text-text-secondary max-[760px]:[&_p]:text-[13px] leading-relaxed"><div><span className="text-[13px] leading-relaxed font-bold tracking-[2px] text-primary">YOUR ACADEMIC WORKSPACE</span><h1>Supervisor dashboard</h1></div></div><section className="flex items-center justify-between gap-[25px] overflow-hidden rounded-panel border border-primary-border bg-primary-soft p-8 text-foreground max-[760px]:p-6 [&>div:first-child]:min-w-0 [&>div:first-child]:max-w-[570px] [&_h2]:mt-[19px] [&_h2]:mb-[13px] [&_h2]:text-[clamp(23px,2.2vw,31px)] [&_h2]:font-semibold [&_h2]:tracking-[-.7px] [&_h2]:[overflow-wrap:anywhere] [&_p]:m-0 [&_p]:text-sm [&_p]:leading-[1.9] [&_p]:text-text-secondary"><div><span className="text-[13px] leading-relaxed font-bold tracking-[2px] text-primary max-[680px]:text-[13px] leading-relaxed">A NEW CHAPTER IN GUIDANCE</span><h2>Welcome, {supervisor.name}.</h2><p>Your supervisor account is connected to {supervisor.departmentName}.</p><div className="mt-6 flex items-center gap-2.5 text-[13px] leading-relaxed text-primary-active">◇ {supervisor.university}</div></div></section><div className="mt-7"><ProposalList supervisor /></div><ChatInbox compact supervisor /></div></section></>
  );
}
