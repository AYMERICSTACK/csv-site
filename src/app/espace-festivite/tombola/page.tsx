import {requireRole} from "@/lib/auth-guard";
import {prisma} from "@/lib/prisma";
import {RAFFLE_ID,isEventDay} from "@/lib/raffle";
import Dashboard from "@/components/tombola/Dashboard";
import {toggleRaffle,drawWinner,resolveWin,setRaffleMaxPrizes} from "./actions";
export const dynamic="force-dynamic";
export default async function AdminTombola(){await requireRole(["admin","festivite"]);const [settings,participants,wins]=await Promise.all([prisma.raffleSettings.findUnique({where:{id:RAFFLE_ID}}),prisma.raffleParticipant.findMany({orderBy:[{lastName:"asc"},{firstName:"asc"}]}),prisma.raffleWin.findMany({include:{participant:true},orderBy:{prizeNumber:"desc"}})]);const confirmed=wins.filter(w=>w.status==="confirmed").length;const pending=wins.some(w=>w.status==="pending");const used=new Set(wins.map(w=>w.participantId));return <Dashboard test={false} open={Boolean(settings?.isOpen&&isEventDay())} participantList={participants} wins={wins} maxPrizes={settings?.maxPrizes??0} canToggle={Boolean(settings?.isOpen)||isEventDay()} canDraw={isEventDay()&&!settings?.isOpen&&!pending&&confirmed<(settings?.maxPrizes??0)&&participants.some(p=>!used.has(p.id))} setMaxPrizes={setRaffleMaxPrizes} toggle={toggleRaffle} draw={drawWinner} resolve={resolveWin}/>;}
