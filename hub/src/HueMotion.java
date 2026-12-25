package no.garasjegym.start;
import java.util.*;
import org.json.*;
import java.time.Instant;

final class HueMotion {
 static final class Sensor {
  final String id,name;
  Sensor(String id,String name){this.id=id;this.name=name;}
 }
 static boolean valid(String id){return id!=null&&id.matches("[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}");}
 static List<Sensor> sensors(JSONArray motions,JSONArray devices)throws JSONException{
  Map<String,String> names=new HashMap<>();
  for(int i=0;i<devices.length();i++){
   JSONObject d=devices.getJSONObject(i), meta=d.optJSONObject("metadata");
   if(meta!=null)names.put(d.getString("id"),meta.optString("name",""));
  }
  List<Sensor> result=new ArrayList<>();
  for(int i=0;i<motions.length();i++){
   JSONObject m=motions.getJSONObject(i),owner=m.optJSONObject("owner");
   String id=m.optString("id");
   if(!"motion".equals(m.optString("type"))||!valid(id))continue;
   String label=owner==null?null:names.get(owner.optString("rid"));
   if(label==null||label.trim().isEmpty())label="Hue-sensor";
   result.add(new Sensor(id,label+" · "+id.substring(0,4)));
  }
  return result;
 }
 static JSONObject resource(JSONArray rows,String type,String id)throws JSONException{
  if(!valid(id)||rows.length()!=1)return null;
  JSONObject o=rows.getJSONObject(0);
  return type.equals(o.optString("type"))&&id.equals(o.optString("id"))?o:null;
 }
 static Boolean motion(JSONObject sensor,long now){
  if(sensor==null||!sensor.optBoolean("enabled",true))return null;
  JSONObject m=sensor.optJSONObject("motion");
  if(m==null||!m.optBoolean("motion_valid",true))return null;
  JSONObject r=m.optJSONObject("motion_report");
  if(r==null)r=m;
  Object state=r.opt("motion");
  if(!(state instanceof Boolean))return null;
  if(Boolean.TRUE.equals(state)&&r.has("changed")){
   try{
    long age=now-Instant.parse(r.getString("changed")).toEpochMilli();
    if(age>90000||age< -30000)return null;
   }catch(Exception invalid){return null;}
  }
  return (Boolean)state;
 }
 static boolean isOff(JSONObject group){
  JSONObject on=group==null?null:group.optJSONObject("on");
  return on!=null&&Boolean.FALSE.equals(on.opt("on"));
 }
 static boolean guard(boolean auto,String phase){
  return auto&&("prepare".equals(phase)||"work".equals(phase)||"rest".equals(phase));
 }
 private boolean seen,blocked;
 void manualOff(){blocked=true;}
 boolean arrival(Boolean state){
  if(state==null)return false;
  if(!state){seen=false;blocked=false;return false;}
  if(seen||blocked)return false;
  seen=true;return true;
 }
}
