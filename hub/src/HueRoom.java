package no.garasjegym.start;
import org.json.*;
import java.util.*;
final class HueRoom {
 static class Problem extends Exception { Problem(String msg){super(msg);} }
 final String id;
 final int count;
 private HueRoom(String id,int count){this.id=id;this.count=count;}
 String label(){return "Garasje · "+count+" lys";}
 static String group(JSONArray rooms,JSONArray devices)throws JSONException,Problem {
  return inspect(rooms,devices).id;
 }
 static HueRoom inspect(JSONArray rooms,JSONArray devices)throws JSONException,Problem {
  JSONObject room=null;
  for(int i=0;i<rooms.length();i++){
   JSONObject item=rooms.getJSONObject(i);
   if(!"room".equals(item.optString("type"))||!"Garasje".equalsIgnoreCase(item.getJSONObject("metadata").optString("name").trim()))continue;
   if(room!=null)throw new Problem("Fann fleire rom med namnet Garasje.");
   room=item;
  }
  if(room==null)throw new Problem("Fann ikkje rommet Garasje. Sjekk romnamnet i Hue.");
  String id=null;
  Set<String> lights=new HashSet<>();
  JSONArray services=room.getJSONArray("services");
  for(int j=0;j<services.length();j++){
   JSONObject s=services.getJSONObject(j);
   if(!"grouped_light".equals(s.optString("rtype")))continue;
   if(id!=null)throw new Problem("Fleire lysgrupper i rommet Garasje.");
   id=s.optString("rid");
  }
  if(id==null||!id.matches("[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"))throw new Problem("Rommet Garasje manglar ei gyldig lysgruppe.");
  Map<String,JSONObject> byId=new HashMap<>();
  for(int i=0;i<devices.length();i++){
   JSONObject d=devices.getJSONObject(i);
   byId.put(d.getString("id"),d);
  }
  JSONArray children=room.getJSONArray("children");
  for(int i=0;i<children.length();i++){
   JSONObject child=children.getJSONObject(i);
   if("light".equals(child.optString("rtype"))){lights.add(child.getString("rid"));continue;}
   if(!"device".equals(child.optString("rtype")))continue;
   JSONObject device=byId.get(child.getString("rid"));
   if(device==null)throw new Problem("Ufullstendig utstyrsliste. Sjekk rommet på nytt.");
   JSONArray resources=device.getJSONArray("services");
   for(int j=0;j<resources.length();j++){
    JSONObject s=resources.getJSONObject(j);
    if("light".equals(s.optString("rtype")))lights.add(s.getString("rid"));
   }
  }
  if(lights.contains(""))throw new Problem("Ufullstendig lysliste. Sjekk rommet på nytt.");
  if(lights.isEmpty())throw new Problem("Ingen lys i Garasje. Legg til lys i Hue-appen og trykk Oppdater lys.");
  return new HueRoom(id,lights.size());
 }
}
