package no.garasjegym.start;
import org.json.*;
public class HueRoomCheck {
 static final String ID="12345678-1234-1234-1234-123456789abc";
 static JSONObject ref(String type,String id)throws JSONException{return new JSONObject().put("rtype",type).put("rid",id);}
 static JSONObject room(String name,JSONArray kids)throws JSONException{return new JSONObject().put("type","room").put("metadata",new JSONObject().put("name",name)).put("children",kids).put("services",new JSONArray().put(ref("grouped_light",ID)));}
 static void rejected(JSONArray rooms,JSONArray devs)throws Exception{
  try{HueRoom.inspect(rooms,devs);throw new AssertionError("unexpected target");}catch(HueRoom.Problem expected){}
 }
 public static void main(String[] args)throws Exception{
  JSONArray kids=new JSONArray().put(ref("device","pir")).put(ref("motion","m"));
  JSONArray devs=new JSONArray().put(new JSONObject().put("id","pir").put("services",new JSONArray().put(ref("motion","m")).put(ref("temperature","t")).put(ref("light_level","level")).put(ref("device_power","p"))));
  JSONArray rooms=new JSONArray().put(room("Stove",new JSONArray().put(ref("light","unrelated")))).put(room(" GARASJE ",kids));
  rejected(rooms,devs);
  for(int i=1;i<=50;i++){
   String id="light"+i;
   kids.put(ref("device","dev"+i));
   devs.put(new JSONObject().put("id","dev"+i).put("services",new JSONArray().put(ref("light",id)).put(ref("zigbee_connectivity","z"+i))));
   kids.put(ref("light",id));
   HueRoom target=HueRoom.inspect(rooms,devs);
   assert target.id.equals(ID)&&target.count==i&&target.label().equals("Garasje · "+i+" lys");
  }
  rejected(new JSONArray().put(room("Garasje",kids)).put(room("Garasje",kids)),devs);
  rejected(new JSONArray().put(room("Garasje",kids).put("services",new JSONArray())),devs);
  rejected(new JSONArray().put(room("Stove",kids)),devs);
  rejected(new JSONArray().put(room("Garasje",new JSONArray().put(ref("device","missing")))),devs);
  System.out.println("Pass: 1–50 lights with sensor, duplicate refs, isolation and 5 invalid rooms");
 }
}
