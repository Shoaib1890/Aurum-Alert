import { NextRequest, NextResponse } from 'next/server';
import { priceAlertStore } from '@/lib/alerts/store';
import { validateAlertInput } from '@/lib/alerts/evaluator';

export const dynamic = 'force-dynamic';

/**
 * GET /api/alerts
 * Lists all configured custom price-target alerts + current storage backend.
 */
export async function GET() {
  try {
    const alerts = await priceAlertStore.listAlerts();
    return NextResponse.json({
      success: true,
      storageMode: priceAlertStore.getStorageMode(),
      alerts,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load alerts';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/**
 * POST /api/alerts
 * Creates a new custom price-target alert.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON body.' },
        { status: 400 }
      );
    }

    const validation = validateAlertInput({
      metal: body.metal,
      condition: body.condition,
      targetPrice: body.targetPrice,
      label: body.label,
      chatId: body.chatId,
      source: 'web',
    });

    if (!validation.valid || !validation.sanitized) {
      return NextResponse.json(
        { success: false, error: validation.error || 'Invalid alert payload.' },
        { status: 400 }
      );
    }

    const alert = await priceAlertStore.createAlert(validation.sanitized);
    return NextResponse.json(
      {
        success: true,
        storageMode: priceAlertStore.getStorageMode(),
        alert,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create alert';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/**
 * PATCH /api/alerts
 * Toggles an alert active/paused (also re-arms a previously triggered alert).
 */
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body?.id || typeof body.active !== 'boolean') {
      return NextResponse.json(
        { success: false, error: 'Both "id" and boolean "active" are required.' },
        { status: 400 }
      );
    }

    const updated = await priceAlertStore.toggleAlert(String(body.id), body.active);
    if (!updated) {
      return NextResponse.json(
        { success: false, error: `Alert "${body.id}" not found.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, alert: updated });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update alert';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

/**
 * DELETE /api/alerts?id=<alertId>
 * Removes a custom price-target alert.
 */
export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Query parameter "id" is required.' },
        { status: 400 }
      );
    }

    const deleted = await priceAlertStore.deleteAlert(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: `Alert "${id}" not found.` },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, deletedId: id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete alert';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
