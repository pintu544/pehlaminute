import { bloodGroups, validContact, type AlertDraft, type Profile } from "./alerts";

function checksum(text: string) {
  let crc = 0xffff;
  for (let index = 0; index < text.length; index++) {
    crc ^= text.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit++) crc = ((crc << 1) ^ (crc & 0x8000 ? 0x1021 : 0)) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function smsSegments(message: string) {
  // The SMS uses GSM-7. Pipes use the extension table (two septets).
  const septets = message.length + (message.match(/[|^{}\\\[\]~]/g)?.length ?? 0);
  return septets <= 160 ? Number(septets > 0) : Math.ceil(septets / 153);
}

export function encodeSms(alert: AlertDraft) {
  const { location } = alert;
  const flag = location.source === "sample" ? "F" : location.source === "unavailable" ? "U" : "";
  const severity = (alert.severity === "severe" ? "S" : "M") + flag;
  const coords = location.source === "unavailable" ? "0.00000,0.00000" : `${location.lat.toFixed(5)},${location.lng.toFixed(5)}`;
  const body = [
    "PM1", alert.id, coords, severity,
    alert.profile.blood === "Unknown" ? "-" : alert.profile.blood,
    alert.profile.contact || "-", Math.floor(alert.detectedAt / 1000),
  ].join("|");
  const notice = alert.severity === "severe" ? "Durghatna! Madad chahiye. Possible crash." :
    "Madad chahiye. Rider check-in unanswered.";
  const position = location.source === "unavailable" ? "Location unavailable." :
    `${location.source === "sample" ? "SAMPLE LOCATION: " : ""}https://maps.google.com/?q=${coords}`;
  return `${alert.source === "simulated" ? "SIMULATED: " : ""}${notice}\n${position}\n${body}|${checksum(body)}`;
}

export function decodeSms(raw: string) {
  const packet = raw.match(/\bPM1\|(?:[^|\s]*\|){6}[0-9a-fA-F]{4}(?=\s|$)/)?.[0];
  if (!packet || smsSegments(packet) > 2) {
    throw new Error("Use a complete PM1 packet.");
  }
  const fields = packet.split("|");
  const [, id, coords, severity, blood, contact, time, check] = fields;
  if (checksum(fields.slice(0, -1).join("|")) !== check.toUpperCase()) throw new Error("Checksum mismatch. Recopy the complete packet.");
  const [lat, lng] = coords.split(",").map(Number);
  if (!/^(SIM|PM)-[A-Za-z0-9-]{1,40}$/.test(id) ||
      !/^-?\d{1,3}(?:\.\d{1,5})?,-?\d{1,3}(?:\.\d{1,5})?$/.test(coords) ||
      Math.abs(lat) > 90 || Math.abs(lng) > 180 ||
      !/^[SM][FU]?$/.test(severity) || (id.startsWith("SIM-") && !severity.endsWith("F")) ||
      (severity.endsWith("U") && (lat !== 0 || lng !== 0)) ||
      (blood !== "-" && !bloodGroups.includes(blood as Profile["blood"])) ||
      (contact !== "-" && (!contact || !validContact(contact))) ||
      !/^\d{1,12}$/.test(time) || Number(time) <= 0) throw new Error("A PM1 field is out of range.");
  const unavailable = severity.endsWith("U");
  return {
    id, lat: unavailable ? null : lat, lng: unavailable ? null : lng, unavailable,
    severity: severity[0] === "S" ? "severe" as const : "minor" as const,
    sample: severity.endsWith("F"), simulated: id.startsWith("SIM-"),
    blood: blood === "-" ? "Unknown" : blood, contact: contact === "-" ? "" : contact,
    detectedAt: Number(time) * 1000,
  };
}
