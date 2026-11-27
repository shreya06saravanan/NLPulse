import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from ..config import settings
from ..deps import get_current_user
from ..models import User

router = APIRouter(prefix="/emergency", tags=["Emergency assistance"])

class NearbyRequest(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    radius_meters: int = Field(default=5000, ge=500, le=50000)

@router.post("/nearby")
async def nearby_services(payload: NearbyRequest, user: User = Depends(get_current_user)):
    if not settings.google_maps_api_key:
        return {"configured": False, "message": "Nearby search is not configured. Use your phone's emergency dialer if urgent.",
                "maps_url": f"https://www.google.com/maps/search/hospitals/@{payload.latitude},{payload.longitude},14z", "places": []}
    endpoint = "https://places.googleapis.com/v1/places:searchNearby"
    body = {"includedTypes": ["hospital"], "maxResultCount": 15,
            "locationRestriction": {"circle": {"center": {"latitude": payload.latitude, "longitude": payload.longitude}, "radius": payload.radius_meters}}}
    headers = {"Content-Type": "application/json", "X-Goog-Api-Key": settings.google_maps_api_key,
               "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.location,places.nationalPhoneNumber,places.googleMapsUri"}
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            response = await client.post(endpoint, json=body, headers=headers)
            response.raise_for_status()
            data = response.json()
        return {"configured": True, "places": data.get("places", []),
                "maps_url": f"https://www.google.com/maps/search/hospitals/@{payload.latitude},{payload.longitude},14z"}
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail="Nearby hospital lookup failed. Open the map directly or call emergency services.") from exc
