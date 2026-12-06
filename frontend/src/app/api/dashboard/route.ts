import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
    try {
        const session = await auth.api.getSession({
            headers: request.headers,
        });

        if (!session?.user) {
            return NextResponse.json(
                { error: "Acesso não autorizado." },
                { status: 401 }
            );
        }

        const ticketsQuery = prisma.ticket.groupBy({
            by: ["status"],
            orderBy: { status: "asc" },
            where: { deleted: false },
            _count: { _all: true },
        });

        const ordersQuery = prisma.order.groupBy({
            by: ["status"],
            orderBy: { status: "asc" },
            _count: { _all: true },
            _sum: { amount: true },
        });

        const bundlesQuery = prisma.order.groupBy({
            by: ["bundle"],
            orderBy: { bundle: "asc" },
            where: { status: "PAID" },
            _count: { _all: true },
            _sum: { amount: true },
        });

        const verifiedQuery = prisma.ticket.count({
            where: {
                deleted: false,
                emailVerified: true,
            },
        });

        const [tickets, orders, bundles, verified] =
            await prisma.$transaction([
                ticketsQuery,
                ordersQuery,
                bundlesQuery,
                verifiedQuery,
            ], {
                isolationLevel: "RepeatableRead",
            });




        const ticketCount = (status: string) =>
            tickets.find(t => t.status === status)?._count._all ?? 0;

        const orderCount = (status: string) =>
            orders.find(o => o.status === status)?._count._all ?? 0;

        const total = tickets.reduce(
            (sum, t) => sum + t._count._all, 0
        );

        const totalOrders = orders.reduce(
            (sum, o) => sum + o._count._all, 0
        );

        const paid = orderCount("PAID");

        return NextResponse.json({
            tickets: {
                total,
                verified,
                toDo: ticketCount("TO_DO"),
                inProgress: ticketCount("IN_PROGRESS"),
                done: ticketCount("DONE"),
            },
            orders: {
                total: totalOrders,
                pending: orderCount("PENDING"),
                paid,
                cancelled: orderCount("CANCELLED"),
            },
            financial: {
                revenue:
                    orders.find(o => o.status === "PAID")?._sum.amount ?? 0,
                pending:
                    orders.find(o => o.status === "PENDING")?._sum.amount ?? 0,
                conversionRate:
                    totalOrders > 0 ? (paid / totalOrders) * 100 : 0,
            },
            bundles: bundles.map(bundle => ({
                bundle: bundle.bundle,
                sales: bundle._count._all,
                revenue: bundle._sum.amount ?? 0,
            })),
        }, {
            headers: {
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        console.error("Erro ao consultar dashboard:", error);

        return NextResponse.json(
            { error: "Erro interno ao consultar dashboard." },
            { status: 500 }
        );
    }
}