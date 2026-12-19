import { nearbyCity } from "./api";

export interface Located {
  city: { name: string; region?: string; country?: string };
  coords: [number, number];
}

/** The visitor's own city, after the browser has asked them. The error text is ready to show. */
export function findMyCity(): Promise<Located> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("This browser cannot share a location. Type your city instead."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        nearbyCity(coords.latitude, coords.longitude)
          .then((city) =>
            city
              ? resolve({ city, coords: [coords.latitude, coords.longitude] })
              : reject(new Error("We found no city near you. Type one instead."))
          )
          .catch(() => reject(new Error("Your location could not be checked. Type your city instead.")));
      },
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? "Location is blocked in your browser. Allow it, or type your city."
              : "Your location was not found. Type your city instead."
          )
        ),
      { timeout: 10000, maximumAge: 600000 }
    );
  });
}
