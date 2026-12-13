import Link from "next/link";
import { ArrowRight, Bot, Phone } from "lucide-react";
import { WhatsAppSimulator } from "@/components/dashboard/whatsapp-simulator";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireOwner } from "@/lib/auth-guard";
import { listWhatsAppSessions } from "@/lib/ai/assistant";
import { getTenantById } from "@/lib/repositories";
import { dateLabel, timeLabel } from "@/lib/time";
import { whatsappMode } from "@/lib/whatsapp/client";
import { maskPhone } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = { title: "WhatsApp simulator" };

export default async function WhatsAppPage() {
  const session = await requireOwner();
  if (!session?.user?.tenantId) return null;
  const tenant = await getTenantById(session.user.tenantId);
  if (!tenant) return null;

  const sessions = await listWhatsAppSessions(tenant.id);
  const mode = whatsappMode();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-3xl">WhatsApp simulator</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Send a message as a customer. It hits the same webhook pipeline, AI tools, and message log as production.
          </p>
        </div>
        <Badge variant={mode === "live" ? "success" : "outline"} className="gap-1.5 px-3 py-1">
          <Bot className="h-3 w-3" /> {mode === "live" ? "WhatsApp live" : "WhatsApp mock"}
        </Badge>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <WhatsAppSimulator defaultPhone="9876543210" slug={tenant.slug} />

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">What to try</h2>
            <ol className="mt-2.5 space-y-2 text-[11px] leading-relaxed text-foreground/70">
              <li><span className="font-semibold text-foreground">1.</span> “Kal shaam 4 baje haircut available hai?” — live slots in Hinglish.</li>
              <li><span className="font-semibold text-foreground">2.</span> Pick a slot, give a name, then reply “Haan”. A booking is created with a payment link.</li>
              <li><span className="font-semibold text-foreground">3.</span> Reply “reschedule” or “cancel” to exercise the policy engine.</li>
              <li><span className="font-semibold text-foreground">4.</span> Reply “STOP” to see opt-out handling; “START” to turn messages back on.</li>
            </ol>
            <p className="mt-3 rounded-xl bg-secondary/50 p-2.5 text-[10px] leading-relaxed text-muted-foreground">
              The assistant never invents prices or slots. It reads this business's services, hours, holidays, FAQs, and live calendar through tools.
            </p>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b bg-secondary/30 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold">Recent conversations</h2>
                <p className="text-[10px] text-muted-foreground">Persisted per phone number.</p>
              </div>
              <Link href="/dashboard/messages?kind=AUTO_REPLY" className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-foreground">
                Log <ArrowRight className="h-2.5 w-2.5" />
              </Link>
            </div>
            {sessions.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <Phone className="mx-auto h-5 w-5 text-muted-foreground" />
                <p className="mt-2 text-xs font-semibold">No WhatsApp conversations yet</p>
                <p className="mt-1 text-[10px] text-muted-foreground">Send the first message on the left.</p>
              </div>
            ) : (
              <ul className="divide-y">
                {sessions.slice(0, 8).map((item) => {
                  const last = item.messages[0];
                  return (
                    <li key={item.id} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold">{item.phone ? maskPhone(item.phone) : "Web visitor"}</p>
                        <span className="text-[9px] text-muted-foreground">
                          {dateLabel(item.updatedAt, tenant.timezone)} {timeLabel(item.updatedAt, tenant.timezone)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[10px] text-muted-foreground">{last?.content ?? "No messages"}</p>
                      {item.handedOff && <Badge variant="warning" className="mt-1 text-[8px]">Human handoff</Badge>}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold">Go live later</h2>
            <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
              Set <code className="rounded bg-secondary px-1">WHATSAPP_MODE=live</code>, add the Cloud API token, app secret, verify token, and each tenant's phone number ID.
              Inbound signatures are verified before any message is processed.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
