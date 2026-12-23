package no.garasjegym.probe;
import org.json.*;
import java.util.HashSet;
final class Zone {
 static String group(JSONArray zones)throws JSONException{
  String id="";
  for(int i=0;i<zones.length();i++){
   JSONObject z=zones.getJSONObject(i);
   if(!"Garasje".equalsIgnoreCase(z.getJSONObject("metadata").getString("name").trim()))continue;
   if(!id.isEmpty())return "";
   JSONArray members=z.optJSONArray("children"),services=z.optJSONArray("services");
   if(members==null||members.length()!=2||services==null)return "";
   HashSet<String> unique=new HashSet<>();
   for(int j=0;j<2;j++){
    JSONObject m=members.getJSONObject(j);
    if(!"light".equals(m.optString("rtype"))||m.optString("rid").isEmpty()||!unique.add(m.getString("rid")))return "";
   }
   for(int j=0;j<services.length();j++){
    JSONObject s=services.getJSONObject(j);
    if(!"grouped_light".equals(s.optString("rtype")))continue;
    if(!id.isEmpty())return "";
    id=s.optString("rid");
   }
   if(!id.matches("[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"))return "";
  }
  return id;
 }
}
