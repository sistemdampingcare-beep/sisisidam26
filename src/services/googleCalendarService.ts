import { Booking, Client, Region, ServiceItem, TeamMember, BookingAssignment } from '../types/database';

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  startDate: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  isAllDay: boolean;
}

export interface SyncableBooking {
  booking: Booking;
  client?: Client;
  region?: Region;
  service?: ServiceItem;
  assignments?: Array<BookingAssignment & { team_member?: TeamMember }>;
}

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const TIMEZONE_OFFSET = '+07:00'; // WIB (Asia/Jakarta - Solo/Jogja)

function parseGoogleEventDate(dateObj?: { dateTime?: string; date?: string }): {
  dateStr: string;
  timeStr?: string;
  isAllDay: boolean;
} {
  if (dateObj?.date) {
    return { dateStr: dateObj.date, isAllDay: true };
  }
  if (dateObj?.dateTime) {
    const dt = new Date(dateObj.dateTime);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    const hh = String(dt.getHours()).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    return { dateStr: `${yyyy}-${mm}-${dd}`, timeStr: `${hh}:${min}`, isAllDay: false };
  }
  return { dateStr: '', isAllDay: true };
}

function addDaysISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function buildBookingEventPayload(item: SyncableBooking) {
  const { booking, client, region, service, assignments } = item;
  const startTime = (booking.start_time || '08:00').slice(0, 5);
  let endTime = (booking.end_time || '').slice(0, 5);
  let endDate = booking.execution_date;

  if (!endTime) {
    const [sh, sm] = startTime.split(':').map(Number);
    const totalMinutes = sh * 60 + sm + Math.round(Number(booking.duration_hours || 4) * 60);
    const eh = Math.floor((totalMinutes % (24 * 60)) / 60);
    const em = totalMinutes % 60;
    endTime = `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`;
    if (totalMinutes >= 24 * 60) {
      endDate = addDaysISO(booking.execution_date, Math.floor(totalMinutes / (24 * 60)));
    }
  } else if (endTime <= startTime) {
    endDate = addDaysISO(booking.execution_date, 1);
  }

  const executorNames =
    assignments
      ?.map((a) => a.team_member?.full_name)
      .filter(Boolean)
      .join(', ') || 'Belum ditugaskan';

  const summary = `[Dampingcare] ${booking.booking_code} - ${client?.full_name || 'Klien'} (${
    service?.name || 'Layanan'
  })`;

  const location = region?.name
    ? `${booking.service_location} (${region.name})`
    : booking.service_location;

  const descriptionLines = [
    `Kode Booking: ${booking.booking_code}`,
    `Klien: ${client?.full_name || '-'} (${client?.whatsapp || '-'})`,
    `Layanan: ${service?.name || '-'}`,
    `Wilayah: ${region?.name || '-'}`,
    `Pelaksana: ${executorNames}`,
    `Status Booking: ${booking.status}`,
    booking.notes ? `Catatan: ${booking.notes}` : '',
    '',
    'Disinkronkan dari Dampingcare System (SISDAM)',
  ].filter(Boolean);

  return {
    summary,
    location,
    description: descriptionLines.join('\n'),
    start: {
      dateTime: `${booking.execution_date}T${startTime}:00${TIMEZONE_OFFSET}`,
      timeZone: 'Asia/Jakarta',
    },
    end: {
      dateTime: `${endDate}T${endTime}:00${TIMEZONE_OFFSET}`,
      timeZone: 'Asia/Jakarta',
    },
  };
}

export async function listCalendarEventsForMonth(
  accessToken: string,
  year: number,
  monthZeroIndexed: number
): Promise<GoogleCalendarEventItem[]> {
  const startMonth = new Date(year, monthZeroIndexed, 1, 0, 0, 0);
  const endMonth = new Date(year, monthZeroIndexed + 1, 0, 23, 59, 59);

  const params = new URLSearchParams({
    timeMin: startMonth.toISOString(),
    timeMax: endMonth.toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });

  const res = await fetch(`${CALENDAR_API_BASE}?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401) {
    throw new Error('CALENDAR_UNAUTHORIZED');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal memuat Google Calendar (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const items: any[] = data.items || [];

  return items.map((ev) => {
    const startParsed = parseGoogleEventDate(ev.start);
    const endParsed = parseGoogleEventDate(ev.end);
    return {
      id: ev.id,
      summary: ev.summary || '(Tanpa Judul)',
      description: ev.description || '',
      location: ev.location || '',
      htmlLink: ev.htmlLink || '',
      startDate: startParsed.dateStr,
      startTime: startParsed.timeStr,
      endTime: endParsed.timeStr,
      isAllDay: startParsed.isAllDay,
    };
  });
}

export async function upsertBookingCalendarEvent(
  accessToken: string,
  item: SyncableBooking
): Promise<{ id: string; htmlLink: string }> {
  const body = buildBookingEventPayload(item);
  const existingEventId = item.booking.google_calendar_event_id;

  if (existingEventId) {
    const patchRes = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(existingEventId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (patchRes.status === 401) throw new Error('CALENDAR_UNAUTHORIZED');
    if (patchRes.ok) {
      const updated = await patchRes.json();
      return { id: updated.id, htmlLink: updated.htmlLink || '' };
    }
    if (patchRes.status !== 404 && patchRes.status !== 410) {
      const errText = await patchRes.text();
      throw new Error(`Gagal memperbarui acara Google Calendar: ${errText}`);
    }
  }

  const createRes = await fetch(CALENDAR_API_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (createRes.status === 401) throw new Error('CALENDAR_UNAUTHORIZED');
  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Gagal menambahkan acara ke Google Calendar: ${errText}`);
  }

  const created = await createRes.json();
  return { id: created.id, htmlLink: created.htmlLink || '' };
}

export async function deleteBookingCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const res = await fetch(`${CALENDAR_API_BASE}/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (res.status === 401) throw new Error('CALENDAR_UNAUTHORIZED');
  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const errText = await res.text();
    throw new Error(`Gagal menghapus acara Google Calendar: ${errText}`);
  }
}
