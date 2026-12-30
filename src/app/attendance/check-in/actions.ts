import { api } from "@/lib/api";

export async function addLocation(data: FormData) {
  await api("addLocation", {
    name: data.get("name"),
    latitude: Number(data.get("latitude")),
    longitude: Number(data.get("longitude")),
    radius_m: Number(data.get("radius_m")),
  });
}
