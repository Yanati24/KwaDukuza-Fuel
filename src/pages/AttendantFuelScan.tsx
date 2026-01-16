import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole } from '@/hooks/useUserRole';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Fuel, ScanLine, Check, Camera, Calculator, Loader2, X, Upload, Receipt, LogOut, User } from 'lucide-react';

const AttendantFuelScan = () => {
  const { user, signOut } = useAuth();
  const { role, loading: roleLoading, isAttendant } = useUserRole();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const discFileInputRef = useRef<HTMLInputElement>(null);
  const receiptFileInputRef = useRef<HTMLInputElement>(null);
  
  const [registration, setRegistration] = useState('');
  const [litres, setLitres] = useState('');
  const [meterBefore, setMeterBefore] = useState('');
  const [meterAfter, setMeterAfter] = useState('');
  const [discVerified, setDiscVerified] = useState(false);
  const [meterVerified, setMeterVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [vehicleFound, setVehicleFound] = useState<any>(null);
  
  // Camera state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraMode, setCameraMode] = useState<'disc' | 'receipt'>('disc');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [processingOCR, setProcessingOCR] = useState(false);
  const [processingReceipt, setProcessingReceipt] = useState(false);

  // Dynamic pricing from database
  const [pricePerLitre, setPricePerLitre] = useState<number>(0);
  const [rebatePerLitre, setRebatePerLitre] = useState<number>(1.0);
  const [loadingPricing, setLoadingPricing] = useState(true);

  // Auth check - redirect if not attendant
  useEffect(() => {
    if (!roleLoading && user) {
      if (!isAttendant) {
        toast({
          title: "Access Denied",
          description: "You must be an attendant to access this page.",
          variant: "destructive",
        });
        navigate('/attendant-auth');
      }
    } else if (!roleLoading && !user) {
      navigate('/attendant-auth');
    }
  }, [user, role, roleLoading, isAttendant, navigate, toast]);

  // Fetch current FIFO cost and rebate settings
  useEffect(() => {
    const fetchPricing = async () => {
      try {
        const { data: costData } = await supabase.rpc('get_current_fuel_cost');
        if (costData) setPricePerLitre(Number(costData));
        
        const { data: rebateData } = await supabase
          .from('rebate_settings')
          .select('rebate_per_litre')
          .lte('effective_from', new Date().toISOString())
          .order('effective_from', { ascending: false })
          .limit(1)
          .maybeSingle();
        
        if (rebateData) setRebatePerLitre(Number(rebateData.rebate_per_litre));
      } catch (error) {
        console.error('Error fetching pricing:', error);
      } finally {
        setLoadingPricing(false);
      }
    };
    fetchPricing();
  }, []);

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  const totalAmount = Number(litres) * pricePerLitre;
  const rebateAmount = Number(litres) * rebatePerLitre;

  const handleSignOut = async () => {
    await signOut();
    navigate('/attendant-auth');
  };

  const startCamera = async (mode: 'disc' | 'receipt' = 'disc') => {
    try {
      setVideoReady(false);
      setCameraMode(mode);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        toast({
          title: "Camera not supported",
          description: "Your browser or device doesn't support camera access.",
          variant: "destructive",
        });
        return;
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });

      setStream(mediaStream);
      setCameraActive(true);

      toast({
        title: "Camera active",
        description: mode === 'disc' ? "Position the disc in the frame and tap Capture" : "Position the receipt in the frame and tap Capture",
      });
    } catch (error: any) {
      console.error('Camera error:', error);

      let message = "Please enable camera access";
      if (error.name === 'NotAllowedError') {
        message = "Camera access was denied. Please allow camera access in your browser settings.";
      } else if (error.name === 'NotFoundError') {
        message = "No camera found on this device.";
      } else if (error.name === 'NotReadableError') {
        message = "Camera is being used by another application.";
      } else if (error.name === 'SecurityError') {
        message = "Camera access is blocked. Please use HTTPS or open in a new tab.";
      }

      toast({
        title: "Camera access failed",
        description: message,
        variant: "destructive",
      });
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    setCameraActive(false);
    setStream(null);
    setVideoReady(false);
  };

  useEffect(() => {
    if (!cameraActive) {
      setVideoReady(false);
      return;
    }

    if (!stream || !videoRef.current) return;

    const video = videoRef.current;
    video.srcObject = stream;

    const onReady = () => {
      const ok = video.videoWidth > 0 && video.videoHeight > 0;
      setVideoReady(ok);
    };

    video.addEventListener('loadedmetadata', onReady);
    video.addEventListener('canplay', onReady);
    video.play().catch((e) => console.warn('Video play failed:', e));
    onReady();

    return () => {
      video.removeEventListener('loadedmetadata', onReady);
      video.removeEventListener('canplay', onReady);
    };
  }, [cameraActive, stream]);

  const waitForVideoReady = (video: HTMLVideoElement, timeoutMs = 2000) => {
    return new Promise<boolean>((resolve) => {
      if (video.videoWidth > 0 && video.videoHeight > 0) return resolve(true);

      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        video.removeEventListener('loadedmetadata', onReady);
        video.removeEventListener('canplay', onReady);
        resolve(ok);
      };

      const onReady = () => {
        const ok = video.videoWidth > 0 && video.videoHeight > 0;
        finish(ok);
      };

      video.addEventListener('loadedmetadata', onReady);
      video.addEventListener('canplay', onReady);

      window.setTimeout(() => {
        const ok = video.videoWidth > 0 && video.videoHeight > 0;
        finish(ok);
      }, timeoutMs);
    });
  };

  const readFileAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

  const processDiscBase64 = async (base64Data: string) => {
    setProcessingOCR(true);

    try {
      const { data, error } = await supabase.functions.invoke('ocr-meter-reading', {
        body: { imageBase64: base64Data, type: 'disc' },
      });

      if (error) throw error;

      const regRaw = (data?.registration_number as string | undefined)?.trim();
      const discRaw = (data?.disc_number as string | undefined)?.trim();

      const reg = regRaw ? regRaw.toUpperCase() : '';
      const disc = discRaw ? discRaw.toUpperCase() : '';

      if (!reg && !disc) {
        toast({
          title: "Could not read disc",
          description: "Try again with better lighting or a clearer photo.",
          variant: "destructive",
        });
        return;
      }

      setDiscVerified(true);

      toast({
        title: "Disc scanned",
        description: reg ? `Register no: ${reg}` : `Licence no: ${disc}`,
      });

      let vehicleData: any = null;

      if (reg) {
        const { data: byReg } = await supabase
          .from('vehicles')
          .select(`*, taxi_owners (owner_name, contact_number)`)
          .eq('registration_number', reg)
          .maybeSingle();
        vehicleData = byReg;
      }

      if (!vehicleData && disc) {
        const { data: byDisc } = await supabase
          .from('vehicles')
          .select(`*, taxi_owners (owner_name, contact_number)`)
          .eq('disc_number', disc)
          .maybeSingle();
        vehicleData = byDisc;
      }

      if (vehicleData) {
        setVehicleFound(vehicleData);
        setRegistration(String(vehicleData.registration_number || reg).toUpperCase());
        toast({
          title: "Vehicle found",
          description: `${vehicleData.make || 'Vehicle'} owned by ${vehicleData.taxi_owners?.owner_name}`,
        });
      } else {
        if (reg) setRegistration(reg);
        setVehicleFound(null);
        toast({
          title: "Vehicle not in system",
          description: "No vehicle matched the scanned register/licence number.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      console.error('OCR error:', err);
      toast({
        title: "Scan failed",
        description: err?.message || "Please try again",
        variant: "destructive",
      });
    } finally {
      setProcessingOCR(false);
    }
  };

  const openDiscFilePicker = () => discFileInputRef.current?.click();

  const handleDiscFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';

    if (!file) return;

    if (cameraActive) stopCamera();

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const base64 = dataUrl.split(',')[1];
      if (!base64 || base64.length < 100) {
        toast({
          title: "Invalid image",
          description: "Please choose a clearer photo of the disc",
          variant: "destructive",
        });
        return;
      }
      await processDiscBase64(base64);
    } catch (readErr: any) {
      console.error('Disc file read error:', readErr);
      toast({
        title: "Could not read file",
        description: readErr?.message || "Please try another photo",
        variant: "destructive",
      });
    }
  };

  const captureAndProcessDisc = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    if (video.videoWidth === 0 || video.videoHeight === 0) {
      const ok = await waitForVideoReady(video);
      if (!ok) {
        toast({
          title: "Camera not ready",
          description: "Use Upload Disc Photo instead (more reliable on some devices)",
          variant: "destructive",
        });
        return;
      }
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    
    if (!dataUrl || dataUrl === 'data:,' || dataUrl.length < 100) {
      toast({
        title: "Failed to capture image",
        description: "Please try again",
        variant: "destructive",
      });
      return;
    }
    
    const base64Data = dataUrl.split(',')[1];
    stopCamera();
    await processDiscBase64(base64Data);
  };

  const processReceiptBase64 = async (base64Data: string) => {
    setProcessingReceipt(true);

    try {
      const { data, error } = await supabase.functions.invoke('ocr-meter-reading', {
        body: { imageBase64: base64Data, type: 'receipt' },
      });

      if (error) throw error;

      const extractedLitres = data?.litres;
      const extractedAmount = data?.total_amount;

      if (extractedLitres) {
        setLitres(String(extractedLitres));
        toast({
          title: "Receipt scanned",
          description: `Extracted: ${extractedLitres}L${extractedAmount ? `, R${extractedAmount}` : ''}`,
        });
      } else {
        toast({
          title: "Could not read receipt",
          description: "Try again with better lighting or enter details manually.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      console.error('Receipt OCR error:', err);
      toast({
        title: "Scan failed",
        description: err?.message || "Please try again",
        variant: "destructive",
      });
    } finally {
      setProcessingReceipt(false);
    }
  };

  const captureAndProcessReceipt = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    if (video.videoWidth === 0 || video.videoHeight === 0) {
      const ok = await waitForVideoReady(video);
      if (!ok) {
        toast({
          title: "Camera not ready",
          description: "Use Upload Receipt instead",
          variant: "destructive",
        });
        return;
      }
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    
    if (!dataUrl || dataUrl === 'data:,' || dataUrl.length < 100) {
      toast({
        title: "Failed to capture image",
        description: "Please try again",
        variant: "destructive",
      });
      return;
    }
    
    const base64Data = dataUrl.split(',')[1];
    stopCamera();
    await processReceiptBase64(base64Data);
  };

  const openReceiptFilePicker = () => receiptFileInputRef.current?.click();

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';

    if (!file) return;

    if (cameraActive) stopCamera();

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const base64 = dataUrl.split(',')[1];
      if (!base64 || base64.length < 100) {
        toast({
          title: "Invalid image",
          description: "Please choose a clearer photo of the receipt",
          variant: "destructive",
        });
        return;
      }
      await processReceiptBase64(base64);
    } catch (readErr: any) {
      console.error('Receipt file read error:', readErr);
      toast({
        title: "Could not read file",
        description: readErr?.message || "Please try another photo",
        variant: "destructive",
      });
    }
  };

  const searchVehicle = async () => {
    const identifier = registration.trim().toUpperCase();

    if (!identifier) {
      toast({
        title: "Enter registration or disc number",
        description: "Please enter a vehicle register number or licence/disc number",
        variant: "destructive",
      });
      return;
    }

    let { data } = await supabase
      .from('vehicles')
      .select(`*, taxi_owners (owner_name, contact_number)`)
      .eq('registration_number', identifier)
      .maybeSingle();

    if (!data) {
      const res = await supabase
        .from('vehicles')
        .select(`*, taxi_owners (owner_name, contact_number)`)
        .eq('disc_number', identifier)
        .maybeSingle();
      data = res.data;
    }

    if (!data) {
      toast({
        title: "Vehicle not found",
        description: "No vehicle found with that registration or disc number.",
        variant: "destructive",
      });
      setVehicleFound(null);
      return;
    }

    setVehicleFound(data);
    toast({
      title: "Vehicle found",
      description: `${data.make || 'Vehicle'} owned by ${data.taxi_owners?.owner_name}`,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!vehicleFound) {
      toast({
        title: "Scan disc first",
        description: "Please scan the vehicle disc to identify the vehicle before recording the transaction.",
        variant: "destructive",
      });
      return;
    }

    if (!litres || Number(litres) <= 0) {
      toast({
        title: "Enter fuel amount",
        description: "Please scan the receipt or enter the litres filled.",
        variant: "destructive",
      });
      return;
    }

    if (!user) {
      toast({
        title: "Not signed in",
        description: "Please sign in to record transactions.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    
    try {
      // Consume fuel using FIFO and get cost breakdown
      const litresNum = Number(litres);
      const { data: fifoData, error: fifoError } = await supabase.rpc('consume_fuel_fifo', {
        litres_to_consume: litresNum
      });

      if (fifoError) {
        console.error('FIFO error:', fifoError);
        toast({
          title: "Insufficient fuel stock",
          description: "Not enough fuel in inventory. Please check bulk purchases.",
          variant: "destructive",
        });
        setLoading(false);
        return;
      }

      // Calculate weighted average cost
      let totalCost = 0;
      let bulkPurchaseId: string | null = null;
      
      if (fifoData && fifoData.length > 0) {
        fifoData.forEach((batch: any) => {
          totalCost += batch.litres_consumed * batch.cost_per_litre;
        });
        bulkPurchaseId = fifoData[0].batch_id;
      }

      const costPerLitre = litresNum > 0 ? totalCost / litresNum : pricePerLitre;
      const finalTotalAmount = litresNum * pricePerLitre;
      const finalRebateAmount = litresNum * rebatePerLitre;

      const { error } = await supabase.from('fuel_transactions').insert({
        vehicle_id: vehicleFound.id,
        attendant_id: user.id,
        litres: litresNum,
        price_per_litre: pricePerLitre,
        cost_per_litre: costPerLitre,
        total_amount: finalTotalAmount,
        rebate_amount: finalRebateAmount,
        bulk_purchase_id: bulkPurchaseId,
        disc_scan_verified: discVerified,
        meter_scan_verified: meterVerified,
        meter_reading_before: meterBefore ? Number(meterBefore) : null,
        meter_reading_after: meterAfter ? Number(meterAfter) : null,
      });

      if (error) throw error;

      toast({
        title: "Transaction recorded!",
        description: `${litres}L for ${vehicleFound.registration_number} - Owner: ${vehicleFound.taxi_owners?.owner_name}`,
      });
      
      // Reset form
      setRegistration('');
      setLitres('');
      setMeterBefore('');
      setMeterAfter('');
      setDiscVerified(false);
      setMeterVerified(false);
      setVehicleFound(null);
    } catch (err: any) {
      toast({
        title: "Error recording transaction",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Loading state
  if (roleLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-fuel-dark">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-fuel-dark">
      {/* Header */}
      <header className="bg-sidebar-accent/50 border-b border-sidebar-border">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary shadow-lg">
              <Fuel className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-bold" style={{ color: 'hsl(var(--fuel-amber))' }}>Fuel Attendant</h1>
              <p className="text-xs text-muted-foreground">Kwadukuza Taxi Association</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right mr-2 hidden sm:block">
              <p className="text-xs text-muted-foreground">Signed in as</p>
              <p className="text-sm font-medium text-foreground truncate max-w-[150px]">{user?.email}</p>
            </div>
            <Button variant="outline" size="sm" onClick={handleSignOut}>
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline ml-2">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-2xl mx-auto px-4 py-6">
        <div className="space-y-6">
          {/* Hidden file inputs */}
          <input
            ref={discFileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleDiscFileChange}
          />
          <input
            ref={receiptFileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleReceiptFileChange}
          />
          <canvas ref={canvasRef} className="hidden" />

          {/* Camera View */}
          {cameraActive && (
            <div className="rounded-2xl overflow-hidden border border-sidebar-border bg-black relative">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full aspect-video object-cover"
              />
              <div className="absolute inset-0 flex flex-col items-center justify-end p-4 bg-gradient-to-t from-black/60 to-transparent">
                <p className="text-white text-sm mb-4">
                  {cameraMode === 'disc' ? 'Position the vehicle disc in the frame' : 'Position the receipt in the frame'}
                </p>
                <div className="flex gap-3">
                  <Button
                    variant="destructive"
                    onClick={stopCamera}
                  >
                    <X className="h-4 w-4 mr-2" />
                    Cancel
                  </Button>
                  <Button
                    variant="fuel"
                    onClick={cameraMode === 'disc' ? captureAndProcessDisc : captureAndProcessReceipt}
                    disabled={!videoReady || processingOCR || processingReceipt}
                  >
                    {(processingOCR || processingReceipt) ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <Camera className="h-4 w-4 mr-2" />
                        Capture
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Step 1: Scan Disc */}
          <div className="rounded-2xl bg-card border border-border p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className={`flex h-8 w-8 items-center justify-center rounded-full ${vehicleFound ? 'bg-success/20' : 'bg-primary/20'}`}>
                {vehicleFound ? (
                  <Check className="h-4 w-4 text-success" />
                ) : (
                  <span className="text-sm font-bold text-primary">1</span>
                )}
              </div>
              <h2 className="text-lg font-semibold">Scan Vehicle Disc</h2>
            </div>

            {vehicleFound ? (
              <div className="p-4 rounded-xl bg-success/10 border border-success/20">
                <div className="flex items-center gap-3 mb-2">
                  <User className="h-5 w-5 text-success" />
                  <div>
                    <p className="font-semibold text-foreground">{vehicleFound.taxi_owners?.owner_name}</p>
                    <p className="text-sm text-muted-foreground">{vehicleFound.registration_number}</p>
                  </div>
                </div>
                {vehicleFound.make && (
                  <p className="text-sm text-muted-foreground ml-8">
                    {vehicleFound.make} {vehicleFound.model} {vehicleFound.year && `(${vehicleFound.year})`}
                  </p>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-3"
                  onClick={() => {
                    setVehicleFound(null);
                    setRegistration('');
                    setDiscVerified(false);
                  }}
                >
                  Scan Different Vehicle
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    variant="outline"
                    className="h-auto py-4 flex-col gap-2"
                    onClick={() => startCamera('disc')}
                    disabled={processingOCR}
                  >
                    <Camera className="h-6 w-6" />
                    <span>Scan Disc</span>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-auto py-4 flex-col gap-2"
                    onClick={openDiscFilePicker}
                    disabled={processingOCR}
                  >
                    {processingOCR ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      <Upload className="h-6 w-6" />
                    )}
                    <span>Upload Photo</span>
                  </Button>
                </div>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">or enter manually</span>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Input
                    placeholder="Registration or disc number"
                    value={registration}
                    onChange={(e) => setRegistration(e.target.value.toUpperCase())}
                    className="flex-1"
                  />
                  <Button variant="secondary" onClick={searchVehicle}>
                    <ScanLine className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Scan Receipt */}
          {vehicleFound && (
            <div className="rounded-2xl bg-card border border-border p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className={`flex h-8 w-8 items-center justify-center rounded-full ${litres ? 'bg-success/20' : 'bg-primary/20'}`}>
                  {litres ? (
                    <Check className="h-4 w-4 text-success" />
                  ) : (
                    <span className="text-sm font-bold text-primary">2</span>
                  )}
                </div>
                <h2 className="text-lg font-semibold">Scan Fuel Receipt</h2>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    variant="outline"
                    className="h-auto py-4 flex-col gap-2"
                    onClick={() => startCamera('receipt')}
                    disabled={processingReceipt}
                  >
                    <Receipt className="h-6 w-6" />
                    <span>Scan Receipt</span>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-auto py-4 flex-col gap-2"
                    onClick={openReceiptFilePicker}
                    disabled={processingReceipt}
                  >
                    {processingReceipt ? (
                      <Loader2 className="h-6 w-6 animate-spin" />
                    ) : (
                      <Upload className="h-6 w-6" />
                    )}
                    <span>Upload Receipt</span>
                  </Button>
                </div>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-border" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">or enter manually</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="litres">Litres Filled</Label>
                  <Input
                    id="litres"
                    type="number"
                    step="0.01"
                    placeholder="Enter litres"
                    value={litres}
                    onChange={(e) => setLitres(e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Confirm & Save */}
          {vehicleFound && litres && (
            <div className="rounded-2xl bg-card border border-border p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20">
                  <span className="text-sm font-bold text-primary">3</span>
                </div>
                <h2 className="text-lg font-semibold">Confirm Transaction</h2>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-sidebar-accent/50 border border-sidebar-border">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Vehicle</p>
                      <p className="font-medium">{vehicleFound.registration_number}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Owner</p>
                      <p className="font-medium">{vehicleFound.taxi_owners?.owner_name}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Litres</p>
                      <p className="font-medium">{litres}L</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Price/L</p>
                      <p className="font-medium">R{pricePerLitre.toFixed(2)}</p>
                    </div>
                  </div>
                  
                  <div className="mt-4 pt-4 border-t border-sidebar-border flex justify-between items-center">
                    <div>
                      <p className="text-muted-foreground text-sm">Total Amount</p>
                      <p className="text-2xl font-bold text-primary">R{totalAmount.toFixed(2)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-muted-foreground text-sm">Rebate</p>
                      <p className="text-lg font-semibold text-success">+R{rebateAmount.toFixed(2)}</p>
                    </div>
                  </div>
                </div>

                <Button
                  variant="fuel"
                  size="lg"
                  className="w-full"
                  onClick={handleSubmit}
                  disabled={loading || loadingPricing}
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin mr-2" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Calculator className="h-5 w-5 mr-2" />
                      Save Transaction
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default AttendantFuelScan;
