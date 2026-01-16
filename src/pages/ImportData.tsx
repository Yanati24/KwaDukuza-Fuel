import { useState } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Upload, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

// Extracted data from the KWA-DUKUZA/STANGER TAXI OWNER'S ASSOCIATION document
const extractedData = [
  { name: "V.J DLADLA", vehicles: ["NT 21064", "NT 71078", "NT 46880", "NT 66177", "BJ22NZ", "BL48TBZN", "NT 68814", "NT 92073"] },
  { name: "P.S DLAMINI", vehicles: ["NT 86098"] },
  { name: "T.S NZUZA", vehicles: ["NT 58291", "BB87AWZN", "BG52JJZN", "BH28TY", "BH78TT", "BJ64XKZN", "BL40NLZN"] },
  { name: "M.M DUMAKUDE", vehicles: ["NT 13278", "NT 69235", "NT 35998", "BF23FSZM", "NT 48240", "NT 55728"] },
  { name: "B.M GASELE", vehicles: ["NT 73250", "NT 75064", "BK09TMZN"] },
  { name: "K GOVERNDER", vehicles: ["NT 28441", "NT 677", "NT 48464", "NT 2009", "NT 506", "NT 183", "NT 379", "NT 26753"] },
  { name: "N GOVERNDER", vehicles: ["NT 879", "NT 8182"] },
  { name: "B.I GUMEDE", vehicles: ["NT 75753", "NT 85318", "NT 8443", "NT 74261", "NT 85319", "NT 13301", "NT 74262", "BF60HNZN"] },
  { name: "R.J ROBENI", vehicles: ["NT 82579", "NT 14959", "NT 67770", "NT 28753", "NT 87587", "BL34NMZN"] },
  { name: "H.S.S GUMEDE", vehicles: ["BF23CXZN", "NT 41102", "NT 67958", "NT 41058", "NT 72889", "NT 50938", "NT 49350", "NT 89894", "NT 42724", "NT 83126", "NT 61256"] },
  { name: "M.H GUMEDE", vehicles: ["NT 44879", "NT 44167", "NT 42989", "NT 55927", "NT 60797", "NT 28412", "BC03RTZN", "NT 68108"] },
  { name: "N.T.N GUMEDE", vehicles: ["NT 41133", "NT 38059", "NT 47231", "BH88ZRZN"] },
  { name: "B.B GWALA", vehicles: ["NT 71151", "NT 70689", "NT 56680", "NT 44387"] },
  { name: "K HARILAL", vehicles: ["NT 3312", "NT 9908", "NT 23550", "NT 2958", "NT 68108", "BD04RKZN"] },
  { name: "I.A KHANYILE", vehicles: ["NT 78707", "NT 71188", "NT 73212"] },
  { name: "J.B KHANYILE", vehicles: ["NT 75345", "NT 74490", "NT 62493", "NT 54897", "NT 78251", "NT 78088", "BH60ZZ"] },
  { name: "L.N KHANYILE", vehicles: ["NT 59743", "NT 39626", "BJ71GZZN", "NT 53696", "BC06BWZN", "NT 71016"] },
  { name: "N.R KHUMALO", vehicles: ["DB21PKZN", "NT 71574", "NT 51144", "NT 72383", "NT 52577"] },
  { name: "S.A MHLONGO", vehicles: ["NT 28244", "NT 16945", "NT 24796"] },
  { name: "S.W KUBHEKA", vehicles: ["NT 91612", "BB23JB", "NT 91611", "NT 92668", "BB23JG", "NT 91613", "BG52GG", "BC20FW"] },
  { name: "N.M MANQELE", vehicles: ["NT 61877", "NT 61958"] },
  { name: "L MBAMBO", vehicles: ["BJ34PTZN", "NT 31471"] },
  { name: "B.C MBUYISA", vehicles: ["NT 36912", "NT 91690"] },
  { name: "S.N.H MDLULI", vehicles: ["NT 20442", "NT 69645", "BJ33WWZN"] },
  { name: "S.Z MHLONGO", vehicles: ["BB40VFZN", "NT 41914", "NT 82084", "NT 80304", "BK84CCZN", "NT 90936"] },
  { name: "D MHLONGO", vehicles: ["NT 45573", "NT 53943", "NT 60121", "NT 18844", "NT 18068", "NT 3461", "NT 52186", "NT 48859", "BG90CDZN", "NT 71600", "NT 85990"] },
  { name: "D.S MHLONGO", vehicles: ["BH15DR"] },
  { name: "S.T MHLONGO", vehicles: ["NT 6220", "NT 11570", "NT 25786", "BJ71GYZN", "NT 76165", "NT 78026", "NT 76831", "NT 15320"] },
  { name: "Z.L ZUNGU", vehicles: ["NT 76329"] },
  { name: "Z.K MHLONGO", vehicles: ["NT 31163", "NT 33447"] },
  { name: "T.G MKHIZE", vehicles: ["NT 74341", "NT 81293", "NT 38146", "NT 21722", "NT 15875", "NT 55596"] },
  { name: "B.M MKHWANAZI", vehicles: ["NT 65534", "NT 73232", "NT 62033", "NT 80236", "NT 80237", "NT 62486"] },
  { name: "P.S MNGADI", vehicles: ["NT 32793"] },
  { name: "N MNGOMA", vehicles: ["BB33HFZN", "NT 65395", "NT87703", "NT87704", "BF68FWZN"] },
  { name: "M.H MSEZANE", vehicles: ["NT 55412", "NT 56277", "NT 70278", "NT 66507", "NT 70407"] },
  { name: "S.N NDLOVU", vehicles: ["NT 55412", "NT 56277", "NT 70278", "NT 66507", "NT 70407"] },
  { name: "V.M NDLOVU", vehicles: ["NT 60029", "NT 53462", "NT 53732", "NT 47000", "NT 44047", "BH61XW", "NT 57068", "NT 62624", "NT 78098", "NT 71758", "NT 63999"] },
  { name: "S.S NGIBA", vehicles: ["NT 44945", "NT 44292", "NT 53513", "NT 75548", "NT 73085", "NT 50197", "NT 53232", "NT 71951"] },
  { name: "B.M NGCAMU", vehicles: ["BH29VWZN", "NT 26708", "NT 15858", "NT 69118", "NT 70465", "NT 49749", "NT 78281", "BH63LY"] },
  { name: "P.M NGCAMU", vehicles: ["NT 58216", "NT 27610", "BB23JWZN", "NT 53919", "NT 4203", "NT 74886", "NT 46974", "NT 4235", "NT 63238"] },
  { name: "V.M NGCAMU", vehicles: ["NT 50411", "NT 47847", "NT 50946", "NT 70904", "NT 79767", "BB15MGZN", "NT 62418", "BM50TGZN"] },
  { name: "T.N NGCAMU", vehicles: ["BJ64YBZN", "NT82274", "BK86DMZN", "BJ64XVZN", "BK86CVZN", "BK86CNZN", "NT 79296", "BK86BVZN"] },
  { name: "S.C ZONDI", vehicles: ["NT 16414", "NT 35166", "NT 57994", "NT 33012", "NT 61874", "NT 61875", "NT 60927", "NT 58404", "NT 79119", "BG87NF", "NT 68165", "BG87NP", "NT 91600", "NT 91602", "BF23GYZN"] },
];

const ImportData = () => {
  const [importing, setImporting] = useState(false);
  const [importComplete, setImportComplete] = useState(false);
  const [result, setResult] = useState<{ ownersCreated: number; vehiclesCreated: number; errors?: string[] } | null>(null);
  const { toast } = useToast();

  const totalOwners = extractedData.length;
  const totalVehicles = extractedData.reduce((acc, owner) => acc + owner.vehicles.length, 0);

  const handleImport = async () => {
    setImporting(true);
    try {
      const payload = {
        owners: extractedData.map(owner => ({
          name: owner.name,
          vehicles: owner.vehicles.map(reg => ({ registration: reg })),
        })),
      };

      const { data, error } = await supabase.functions.invoke('import-owners-vehicles', {
        body: payload,
      });

      if (error) throw error;

      setResult(data);
      setImportComplete(true);
      toast({
        title: "Import Complete",
        description: `Created ${data.ownersCreated} owners and ${data.vehiclesCreated} vehicles`,
      });
    } catch (error: any) {
      console.error('Import error:', error);
      toast({
        title: "Import Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Import Data</h1>
            <p className="text-muted-foreground">
              Review and import owners and vehicles from spreadsheet
            </p>
          </div>
          <Button
            onClick={handleImport}
            disabled={importing || importComplete}
            size="lg"
          >
            {importing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Importing...
              </>
            ) : importComplete ? (
              <>
                <CheckCircle className="mr-2 h-4 w-4" />
                Import Complete
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Import All Data
              </>
            )}
          </Button>
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Owners
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalOwners}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Vehicles
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalVehicles}</div>
            </CardContent>
          </Card>
          {result && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Import Result
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-sm">
                  <span className="text-green-600 font-medium">{result.ownersCreated}</span> owners,{" "}
                  <span className="text-green-600 font-medium">{result.vehiclesCreated}</span> vehicles created
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {result?.errors && result.errors.length > 0 && (
          <Card className="border-destructive">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <AlertCircle className="h-5 w-5" />
                Import Errors
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc list-inside space-y-1 text-sm">
                {result.errors.map((error, i) => (
                  <li key={i}>{error}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Data Preview */}
        <Card>
          <CardHeader>
            <CardTitle>Data Preview</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[500px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">#</TableHead>
                    <TableHead>Owner Name</TableHead>
                    <TableHead>Vehicles</TableHead>
                    <TableHead className="w-[100px]">Count</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {extractedData.map((owner, index) => (
                    <TableRow key={index}>
                      <TableCell className="font-medium">{index + 1}</TableCell>
                      <TableCell className="font-medium">{owner.name}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {owner.vehicles.slice(0, 5).map((reg, i) => (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {reg}
                            </Badge>
                          ))}
                          {owner.vehicles.length > 5 && (
                            <Badge variant="outline" className="text-xs">
                              +{owner.vehicles.length - 5} more
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{owner.vehicles.length}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default ImportData;
