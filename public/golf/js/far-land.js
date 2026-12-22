// The land far off, in four strips and as many draw calls: the hills under the ground tiles that are too
// far away to be drawn, the fields beyond the playable land, and the woods and main roads on both.
//
// Tiles past `farRange` used to leave a flat plate at the lowest height of the map, up to fifty
// metres under the hills, with a gap to the sky at its rim. Trees end 700 m out, so every wood,
// hedgerow and creek line beyond stood as a flat stain on a bare horizon. Here each tile keeps a
// coarse grid of its real heights and each clump of trees a low hull with a ragged top. The vertex
// shader folds away what the tiles and the trees near the viewer already show, so nothing is
// rebuilt or uploaded while the player moves. Highways and country roads end with the tiles too, and
// went on as a pale smear in the photo: here each is a thin band on the coarse ground.
import * as THREE from 'three';
import { addBatch, batchCityMesh } from './city-batches.js';
import { hasLandFields } from './land-fields.js';
import { ATMOSPHERE_GLSL, FAR_LAND, FAR_LAND_GLSL, LAWN_GLSL, NOISE_GLSL, SCENIC_GLSL, SCENIC_SURFACE_GLSL } from './terrain.js';
import { PAVING_GLSL } from './surface-material.js';
import { PAVING, paveVec } from './paving-colours.js';
import { roadTone } from './road-tones.js';
import { vegUniforms } from './veg-uniforms.js';

// Woods outside the playable land, read from the aerial photos (dark and rough against field and
// pasture; checked against the photo along the creeks north, east and south of town). Cells of
// 16 m from WOODS_X, WOODS_Z; one part per row, three letters per rectangle: two for its column, one for
// its size (width - 1) * 8 + height - 1.
const WOODS_X = -2944, WOODS_Z = -3116, CELL = 16;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const WOODS = 'ACiAHIAKIAN6AVPAXYAkIAndArBA0QBL4BTwClgCsPC7PC9SDFZDMZDScD3qEmPFJiFURFxKGQIGTLHQ_HYrHu7H23H9JIlY,AAHABCAIDALKAkAA0ABNoBUQBYIBcGCmYCuHDAEDBADJJDLADQPD9'
  + 'AElAGLHGRIGVEHPHHejHnyInIIrF,AJCAjBBbDBdFBoICnRDGJDIADNQDxHD2DFTEFUIGPHGSCHjEHmEH9BIoPIqD,ADiAKAANIAQkAXHAkABeCBpQC-KDDGDFFDKBDOOD1DD3BEfBEoHFKYFSDFyH'
  + 'GKEHB5HJpHkL,AOLAYNAyZBaBBuBCdICoRC9ADBJDEFDGADn6DvPD0DEgAElHFLSFxHGOHGWBHAAHdAHwv,AaYAfGAgAAmDAxHA2FBtACJJCcACrGDTTDlNDyGDzCEhCFOBGRBHKMHMQHeAHiA,AEA'
  + 'ANCAaAAcVAlDApKA0IA3FCLQCPaCpNC-BDCADGBDNADSFDkEEiDGMPGQDHJDHsYH9D,AMAAkGAnKAwFAyCA1DA4GBbBBeKCMQDdBDjADowFLIFeoHIB,ABZAOBARoAaNAgBAvEAzJA5FA6QCOACsLC'
  + '6JDBDDNDDZYDeQDppEjJEmPEpCFMBFdRFgAGcCHMRHQ5HYCH23,AAAAPBASjApAAuCCuBDQKDTJDaADgQFbKGKHHPAHeEIlT,ADAARHAYDAqBAtBBfAC3JC7BDMBDVBDiIDqhDxBEkAFZLFdAGPBHW'
  + 'IIkCIoD,AXCAZCAjCApAA6JDUADlAEoHFyCHXD,AQGAcIAlAAyAElFEpHEuKFYCFbAFxGGLBGOBHwv,APBAWAEqfEwCFLJFXAFvBIpE,FZAGJFGMEGNBHbB,AJDFMHFRoFtKHaAHcAHkBHtTH9CIjq'
  + 'IrC,APBEmLFS9FyBGIEGLFHhQHlJHohH2fH6LH8BH-RIDCIQIIiCIqB,EuKFaBFpRGHEGKDHjDHnBIBJIERIRA,ARHApHFsIGWCHkBHmBH_IIHAIhAIjY,AKPAkJAmAA2CGGCGXBGZRHiBHlAHuJIA'
  + 'I,AAHACHAFXAIJAMHAfWAiKEuBE2CGYAHhBHwAImv,ABHADHAkAEsIEzQE3RGZA,AEHAJHE0IFLAFSAFWAIlH,AIHAQDAiAH6HIkC,AeCH2f,AdBE1TE_DFQXHxf,ARKAcAApDE0AFPCFfaFkJH1H,'
  + 'AKMATDAbDAgLAjRE4BFADFdJFjAFmIIkH,AAHACDAFTAMLAXaAcCAiAAoBE5JFbLFmAGEAHXSH7KImf,ABCADCAOBASBAURAdBAjIE2IE-HFZKFeQGDBHWAHaSH9K,AEBAJBAPAARAAkIBKJE6ME9G'
  + 'E_HFOJFTBFfAHdCH_KIjHIlHIqN,AIDE8EFdAGCBHYIHeSH6AIBK,AHCAMCAhgFPEFXCFaIGBCHbIHhTH2VH5CIDRIHD,AFIAJRANZATNAigFRRFVJFYIHkKHxaIAAIGBIIC,ABCAGAASCAkQFATFQ'
  + 'CFUBHfIHmCHpSH1HIFA,ACCAKAAONAQAAVHFDAFOHFSIGAAHgAHnJIJAIkH,ADSHVUHhAH0HImXIrH,ANDAWHAbMAdBE-BFEKHUCHnAIiD,AMCAZME_JFGCFvEH2HH3AIfSIjHIlH,AEJAUBAXLBbD'
  + 'FHCFPAFsQFwAIcR,BaHFISFsBIbB,AFHAKBAPKFNAFwBIcA,AAEABAALDAOEAiGE_DFAAF_KGBAHPYHzGH1HIiE,AMDAYLAjFAqCFJwFVBHQYHpYH3HIgKIkHIpH,ABJAPCAXDAaBAgEAhAApDFLpF'
  + 'UAFWAGQAHRQHbCHnJHrAH0FImXIqEIrA,AEFANBAWCAfBAoDGAIGPAHSIHcBHmEHqAHyDH4HIfB,ACAAcQAhCFNQGOAHTIHWIHdJHjDHnAHxDH2HIdJIjHIlH,AYBAdEAeBAmIFOKHUIHfDHiCHkLH'
  + 'tB,AZHAcFAkABaFFNBGABGIJHVIHZQHeBHgKHnAHsAIcI,AFCAaDAbABCHFLFFMBGBBGDJGHAHVAHYIH5F,AYBEz5E7AE-BFOAGCAH1BH6E,AXAAbBEyBF4BH3DIkHIpA,BBFEzIE5KE_JFIIH7CIm'
  + 'I,AdRBABE4CE7QFJCFKAFMCFlDF3BH4BH8CImA,AYDAaAA2JA6oE3BE7AE9IFHJFNSFkCF2CF8EGABH9JIiLIlC,AEJAXBAvwA8RE2BE5AE9AFGAFQJGBBH_B,AAKATYA_JFSSFVIF7CIAI,ACQATI'
  + 'E9CFOQFVAF1BF9B,AUABABE-EFjMIjB,AAAA8HA-KFSHFTAFiHF0B,A9HFhBFxBFzC,A6IFAFFyB,A7HA-AE_EFwGF1J,FRCFhDFjHF0DF6JF8A,FQBFTBFvBFxCF2LF5C,A4CA6HEsYFPAFUBFuHF'
  + '4BGmD,EuAFVBF7C,A3FA5EA8EFNQFRBFWBFiAFkCFtHFvFF1BF6AF8KGnC,A9BFLJFOJFQAFXEFsEF0AF-E,AHIA4EFAIFJKFNBFxCF_D,AILA2DA7DBBIExBFBQFICFMAFOAFWBFYCFiHFwCF9AGA'
  + 'KGrBIOQ,AKJA_KBCBEwBFEMFGJFhHFjGFrBGCBGqAHyC,A1HA-DBBBE1wHxC,AKAA0BA6AA8JE24E-H,A_BE6YE_kFSjFZ4FkyFrJFuRGkJ,A2GE7QFXLFZAFdcFtGFxE,ABYE9AFEAFaXFsFFuAGj'
  + 'CGlH,ACgAODAPAA0EFZHFkAFmAFpBFrF,AHYANDAzDFTQFiAFuCFwBGkH,AIgAoCArIFAHFBIFXFFhAFoAFqFFvC,ALIAbBAnBApBAsJAxMA1CFBAFdHFeCGiP,AMAAT4AcQAjRAmAE_HFYDFpFFwE'
  + ',ASHATIAWYAwBBCJFnPFxDGhA,AITATAAjIA_LBBBIkC,AHHALCANFAOAA-CBCAFaRGgPGlHIYMIbB,AMEAPKAnCAoAAxDA9BExIFZAH4DIXBIaCIcCIjC,AFOAOHA8BBBBEyYFNYFbNFeHGfDGkHH'
  + '2KIiB,AACACRARAAvIAyCA6JBAAEuGEzYFAHFNBFPQFfHFmFGeE,ABBAIHAPAATAAwAAzLA5CE0gFQTFdHFgHFhYGdCGiHGjC,ACAAEAAJHA1HE1xE_BFOIFifIhB,AKAA2CA4AEcCE8FFTBFhEFnB'
  + 'IdJIgE,APDEdBE2gE9MFUCF-KGfHIaBIcAIfH,AHEAKZA0BA3AE3YE_BFRIFVRGgJGjHGlHG1OIbH,AGCAQAEqYE4QFTAFYCFbGGxbG3FIcP,AKIA5JE5QFWIFZEFcHFeBGhDGkFH3FIeH,AEJA0DA'
  + '4AA7wE6IFBEFaAGeBGgBG4ZH2BH4HH8RIHR,AAUADBAIAAORA2PA7IEyGE7CE-TFCDFdAGiBG8BH5QH_EIAAIrC,AEAAJAANAA1HA4HE8JFDJFFAFaCFfAFhTFkAGySG4IHZHIaCIpK,BZQExDFTgF'
  + 'dEFeBFgHGxCHYHHaPH5HICJIXRIgHIjXImCIoC,AE1BYCBaAEvBEzJE9EFDAFMTFPYFuJFwAGiHGwCHWLHyQIWAIfHIhHIiAInB,ADGALBBZBEwAE1HE-DFAAFQFFZAFfHFtCGfDGjHGvGGyAHzRH6'
  + 'EIDAINqIZHIpA,ABLEzBE2fE_BFELFGBFeHFhCFiAFsDFuAGKBGuFITHIYBIafIiF,FAAFDCFPDFXPFbOFqDFrAGJGGhGH0ZH7CIUHIWPIeHIrE,ATCAWPAYCAZAAzCBaDBbAE0AE6HFBAFHAFNKFZ'
  + 'HFaCFpCGLAGgHGkCHXEH4FIODIRMIVHIqD,AAAALHAUFA2IE7DFCDFMAFdHFnJFrAGMAGlHGwCH1VH8BIPLIYH,ACBAEhAKHAVHA0IA3PE8JFhCFlJGIFGKCGLAHZHH9fIpB,A1HBbAE0HFDQFUHFV'
  + 'IFgCFiRFnAFtCGsIHYHHaHHbCH0DH5DINAIgAIjOIlDIoB,AIAAeDAzJBCDEqGE8AFNQFTAFWAFlAFsCGCZGiDGkHGsAHzAH6FIfFInC,AAPAMOAOQAdDA2GBAKBDBBXLEpFErMEzHE1HFAKFaHFfC'
  + 'F_BGGJGjFGpKGrAH8DISHIZHIgFImB,AHXAOAAQHAYCAcCA0AA8ZBWDBZHEoDEtLE2bE7gFCKFVCFbAFeHFvFF-AGAYGLJGoAHXHHyIH7DIBAITHIaMIcJ,AZBAbBAfCBaAEvaE8ZFEEFcHF9DGCAG'
  + 'FEGmHGnAICCIUHIWNIeCIhL,AGHAPHAWJAaBAgKAwmA5EA9YBVCElGE6JFABFSLFWcFuCFzPF2GF5bGGCGJCGMAGgDGoJHbHIBBIDAIGDIVH,AFHALGAOHAUEAeAAiJAvAA6HA_ABTGBUBBYHE_GFD'
  + 'CFbHFdHFtAFwKF1FF3LGECGHBGKBGhIGlHGnFIHYIRFIYDIoY,ACUAKHATDAVJAkJA3KA7HBSGErAExIE2QE-CFfHGBTGLAGoBHURHZGH_IIFBIHCIJIIjAInAIpQ,ASCAdAAhHAmHAscA1CBRGEyE'
  + 'E0DFUMFrIGaQHYFHaGHcHIAKIDIIaB,ANHARBAVAAcDAlHAobEkGExDFABFrAF5AF9EF_LGbTGhGGkHHVJICIIIA,AAPAbDAiXAnHA3ABQHEwCEzBE1BFXZF3AF6BF-CGiIISD,AHHAIIAMHAQDAZF'
  + 'AaABXDEvCE2IFWBFeFFgFF5AF7LGBIGjAHWJHdBIBBIFCITC,ACFAEDAJHAwYA2AA4HA8FBURBZGFCMFYDFZIFcEF4EGmBHhDICAIUB,AGEAIHAPBAaBAoJAqAA3DA5HA9GEuAFAJFEDFaBF0KF5LG'
  + 'cQGgBGiDHAKHXAHbBHiCIEAIQIIVA,ADCAFCALFAODA1LA6GBYBFZAFbCFdCFzBF2AGjCGlCHdBHgAHjI,AKEAYBAoAA7DFABFXBFfBF3AF7AHCAHeAINEIOB,AmEA0EFBAFFAFhAF0AF2AHzLH-oI'
  + 'KVIWQ,ANBAlDAwaHbbHjPHmHHvZH1SIBYIHPIXY,AAIAhaAnCAvBA2LA-KBICBYBGiQG-HHfaH4AICfIJH,AAAAHCAMBBAAFb4Fj7Fr9GIhGhHGiAGkPHlHHyCIGH,AfJA1AA4BBHAFcwGNAGjEHxA'
  + 'H2AIqD,AcQAjIA5AA-AFdpGKQGiHHgQHzBIoOIrB,GLIHhMIKHILBImP,E_LFeTFhQFlcFqHGMAGgHIkP,BYYFGOFiPH4QIjH,BZBE-AFBiFIHFOKFQAFkHFpHFrZFyHGAIGfCHjPHmHH6QIHPIiHI'
  + 'qB,AVoFJHFhAF-QGjHG-BH8IICfIJHIhFIrA,AVIAYIFKAFNEFfKFrCFuAGhHGkPGmAHbJHiHHlHH9AIBHIGHILHIgD,AJYATQFDQFOBFQIFmOFoCFxAHZIH8CH_MIdSIoA,AJIFEIFLLFdHFhHFlH'
  + 'FsGGfBGiHHhGH4YH9KIMFIVrIbJ,AIIBFFFFAFKHFcHFgHFtBG_DHgCHnFH7AIKHIN6ImI,AsLAwYEyYFHAFaOFeAFqJGHIGgDG-AIkQ,AXRArEAuCAxMEcjE0DFiPFoBGHAHoMIjCIkA,AlYAvBEh'
  + 'CEiAEyKFLHFXUFePFkHFpIFxQHjKHmCHqEIAAIHPINQIRoIiA,AYIAqCAwBBEGBGAExAE1JE3AFJGFNWFRJFVLFqIFyHGjHGwYG-FHrEICeIJGIUQIkC,ApBBHBE6HFMHFQFFUDFmHFrAGRBGhEGkL'
  + 'GuRGzAG3JG5AHiAHsHIAPIGFILAIVIIlC,AoBAzHA_EBOBEcYEmDE5HE7GE-HFIHFnWGSAGgDGnSGtAGxAHeQH_HIWI,AmIAtEA0CA-EBAIBIABPAElBE4FE8OE_VFHHFRRFdHFhAFlBFqPFxHFzSF'
  + '5QGBoGUTGiHGmBGqRGwAHtHIXAImB,AyABBBBJBBQJEyCE2KFCjFKHFVAFbIFgHF2AF5AF-SGEMGGAGXBHuHIKBInA,AsAAuCBKAEzBE1AFRIFsPGlHGrYHvPILAIXw,AvABFIBRAFRAFhRFlEFuFF'
  + 'zHF0AF9BGtQHxPH8QIPYIXIIbI,AsEAyEA0ABGBBLBEeDE3AFLEFNDFeJFkBFvOF7JF-AGGAGVIGZDGgBG-CHzHH9PICX,ArDBHABKABMAEdBEfAFCAFFOFJGFjAFyGF6BGaAHdKH0A,ApJBJAEmJE'
  + '_AFEFFMCFcCFhJFmJFpHF1PF3RF7AGFHGhAHcBHfLHsFIAPIFGILH,AtKAxAAzBE9IFIDFbBFjAFoFF0BGEHGjEH0FH_HIGNIKHIMF,AcCAvBEtQFHCFdQFqOFxHGaQHeAHhHHqLHtCH1HIILINEIQ'
  + 'E,BOEFDHFePGbGGdAGgHGiDHizHpCHuBH2HIOLIRC,AoXBNAFKBFnHFsSF3GF9MGDGGeIGhGGkJG-CHgAHvJH3PH8H,AgBAnFArGAsCAyBBPAFCHFdBFgHFmHFvEFzIF4NF_CGCCGVPGXDGaCGcCGf'
  + 'HHxJH5H,AXRAfBAzIFhgF0AF6UGUBGYJGlDHcBHgDHzCH9PICQIJE,ASgAaGAmCA0EElPEnBFEKFieFuDFwCGAIGdJHdQHiRHlAHyBH6PIEAIGA,ASIAXAAbNBPBEkHFBHFhGFoOFyHF1KGYAHfAIA'
  + 'AILBIjB,ANIAlCBQBFqFFzHF0BF9BGEAGUAGeCH_EIKDIiC,AOBAZDAdNBRBEnAFEAFxAGMHGaBGdDG-HIhB,AUBAfDBAJBbCFAHFDAFeMFrSGgBHdRH2HIADIgBInK,ATAAnYAuZE_GFnBGbJHbJH'
  + 'gAH3PH8EILCIfAIpA,ASAAoQBCDEnCE2BFCAFgBFmAGVAGeHGhAGlHHZIHsBH5HIBC,AcAApIAwIEcCEoDEsHE-EFiQFrIGcHGfHGkBG9CHaIHtAICBIKHIdBInB,ArIAxIElDEpREtHE3CE4AFRTF'
  + 'jCFnPFxHGgMHuQH6LIcBImC,AyABBDEjIE2AE9HFQAFUJFeGFiBFkRFyGGLBGNaGULGdHG8AG_HHZBHdZHiQHwpIbAIlG,BABEkBEmJEpAFXPFfHFpHFzHGRAGWDGiCG7AHaAHjQIJGIaAIkF,BXIE'
  + 'cDEuBE7PFWHFZHFmHFqHFwDF0BGMCGSLGXgGjHG6HG8UHxnIZA,ABbAFBAIDAsHA8BA_ABYIEdDFTIFaHFgMFlCFriGLHGPQGZRGkAG2YG7DHwHH2HH6HIYBImC,A4AA7AA9CBZQEeHFUJFiGFjIGQ'
  + 'IGUBGYAGgAG4PHuNH3PIEDIHAIXAIeR,AKCAtBA5CBbHEfHE-IFjAGRAGXAGaKGeHG0FG3HHrRH5HIFKIICIcJIhAInQ,AFGALBA-JBAAEgHErMEuME-AFrCGTDGWGGcGGfAGiEGkMGzDH7PICJIHB'
  + 'IK4ISEIUTIeA,ACQEhHEtEEwDFTLFbHFjCFnPFxDGZAGmDGyCG1JG-CHACHsJH9OH_QIMoITD,ADIAXBEifExCE4HE6BE9CE_KFDGFIiFOJFSCFVEFcVFgBFlCFsgFyCF0RGDQGKCGMyGUCGbFGdCG'
  + 'fAGnCGqLGuLGxBG7RG_BHBBH_AIDA,AEDAUSBZPEcKEmhEyoE5HE-BFBLFERFHAFQIFXNFfAFkBFpHFtYFzAF3AF6IGEIGJAGVBGXHGaHGhBGoHGsHGwGG2AIRA,ATABYHE1QE8AFWDFZFFhAFmHFq'
  + 'HFrQFwAF8OF-DGGAGZHGjAGpEG1HG6DG7AHgDHvHHxnIDJIWH,AXJAZAAsHEmIEuAE2OE7HFAHFEAFaAFrBF_SGFBGQDGRAGYDGfAGtHG2HHfCHhLHwHH2HH6DH_IICA,AGYATKAWBBXDEdIEmAE6H'
  + 'FfHFkNGEBGhQGnHGuCGxHG0HG4PHjDH3NH_A,AHYAMDAVHEeIE8HFCHFaDFgBFjHFyMGDAGPBGgIGlKGqPG3HHkLHuFH5B,AIYAOBAtCA4HBbCEcIEfIFBHFdIF0HF7CGASGdCGiCGkHGzHG7AHm6,'
  + 'AJQAPAAUBAWHAuBA2JEdAEhAE1EFbDFeFFnPF5NF-BGcCGeDGhBGjHGyHG6HHiAIqI,AKIANAAXHAZKApRAvQA0IEgBEigE4FFcLFiHF1LF3IF_AGbBGfHGgBGmHIXHIpI,AYDAb4AjoAwAA3DBZEE'
  + 'hAEjYE0HE5CFgFFpDF4AF9DGXNGlHGoHGpCGsGHlIHooICMIpA,AHCALDAOJAbQAqPBXIBaJEkYEzGE3HE_BFhEFlPFqAFyHF7CF-RGWBGZMGdDGuVG1HHvAHxnH3HH7EH9jIECIWH,AGAAMEA5EBD'
  + 'IBYCElXE7DFAHFkHFxCFzHF4AF8BGBJGbCGcAGtHG2HHwAH2HH4UH8DIFA,ANEAPHAQCATKAsABEDBFABaBEoHEyHE2HE6AFfBF1BGAFGeFGgQGnEGxHG0HG4HG5C,AVHA6EBXABbBEpFE5AFCBFjH'
  + 'F_EGBAGJCGiBGpSG3G,AODA7DBDCBFAEiDEqcExHE1HFBHF0AGKCGkBGzFH9YIgkIlD,AWHAYAA8REjKEwHE4RE_HFnPFxEGXFGbQGgFGyE,AQCAXHA_KEuNFiFF7KGLJGYGGbAGdAGfEGiHGmAGuP'
  + 'HdKH4HH5AIXH,A8AA-DE0HE5PFgMF0CF5IF9BGNBGVJGZHGhAGjCGoHGwCG6HHwHH7bH_CICJ,AMEAqNA9ABBUEhDE3MFCDFfCFlLFpNFyHF1CGOFGaHGkYGpAG1BG5HHxnH3HH5KIEAIWH,ANJAUH'
  + 'BEABMJEipEtAE7HFAAFkBF2AGPFGWAGbfGkAGmIGtHG2AHZLHvHH2HIhZ,APIATCAYHA_BBLGEzHE2BFrHFzHGFRGhAGsHG4HHbDIgB,ALBANBAQBAVHBABBJJEeAEiJEkAE8HFjHFxFF0DGIBGQEG'
  + 'pXGwVG0fHcfHuHH6YIjH,BEIBMAEdAEvHExAE1AE-GFAPFlCFsGGJAGfHGjHGmPGzHHgHHsOH6CIfB,AWEBBIBFYEcAEwHE4AE9FE_HFoAFtEFwDGRFGXHGhAGkPHhHHrFH5C,ATCAXHArHBGHBHIB'
  + 'SJEyFFCPFkHFmHFqHFvDF8LGSFGgHGiHGuKHi8HqDH4CIXC,AMBBDRBKBBMAEcOEegE6CFELFHSFiGFnFFuBGTFGYPGhCGoHG6HHwHH7Q,ALBANDAqABCHBHHBIBBNAEgUE0ZFGCFK5FS5Fa4FlHFo'
  + 'IFyEF7DF-AGUHGaHG5HHaPHxnH3EH9AIWA,AOKAUEBDABOIExHE4JE7AFaQFedFpAF6DGbfGtAGvHGwAGyBHUJHWAHZGHvHH2FIeD,AYEAqDBKQEjCEzBE3AFKIFNSFQBFoHFrHFzDF8BGVPGsHG4H'
  + ',AQAATCAVMBDHBFABMRBYdEuHFjCF5DGpXGtPGwBG0ZHcZHiaHmIHuAIdEIjN,AGBAMDAeCAfABKIBRbBVIEvEFAPFpHF4CGfHGhHGjHGmPGyOHgBIiC,AKIAZHAcKAsCBEABLQEwHE_HFENFOMF3D'
  + 'GXEGkPG0GG1AG3EG7EHcDHdAHhAIDDIGB,AHIAaOArCAtBA9hBGCBITBVHFCIFGHFHBFNBFkFFmPFqHF0QGgHGiHGwMG2DHiIIBOIEKIoUIrA,AqCAu4A2IA5YBEKBLABQDBXBEtHEyEFDDFfRF1IG'
  + 'RPGTEGYLGoHG1CG6DHwHH7s,ATSAhgA2AA5AA7JBHABPFBRIBUABWFFCCFiKFlHGUFGaHG5BHWKHaIHxnH5NIlR,AAoAIYAYDAcOAiRAlAAoIA9HBLSBZHBaAExAFNAFgIGDPGbfGvBHVDHvGH2PH4'
  + 'D,ADQAWBA8ABFABKCBUBBXMFPHFoFF5ZGVBGsAHUDImK,AEIAXBAfIAjIA6BA-HBDHBGYEuGFFHFHHFOHFrCF9BGFHGZHGpOGrBGzAHTDHWAIoA,AFIAgKAjAA5ABFJBIIBLABNIBQSBTABbHEsEEv'
  + 'EFAHFBCFDKFIHFNCFpDF6RGCHGQHGfGGhHGjHGmLHSCH8AIABIlB,AGBAbCAeDAiEBEABOABUABaGE0JE_BFCAFJJGKsGTBGkLH7BIBAIbBIkB,AHFAYQAfFA6HA_BEwBE2AFGDFmOFqAGGcGgEGiF'
  + 'H6FIWFIcQIjA,AZIAhHA7MBRABWABYFErDE1BFEFFQBFgJFkFF0AGREGSAGoCHbJHwCH5FIdo,AdAAgHA5GBXAEzIE_AFJEFiJFlEFyDFzAF1EGaEGnAGrAHxkH4EIGLIKB,A9GBZFEqDEyIFKDGDK'
  + 'GSDGYDGbbHcAH2LIIJIXC,A4AA_FBBCBQIBXBFLAFPAFjCFwIGBCGOIGTiGqBH-AIBJ,AeAAiBA-EBAABDFBPIEpBE1IFBAFFBFHAFuIFxBFzAF9YGIAGZBGkJHwBH_I,A7DBCHBRIE2AFAAFtIF2A'
  + 'F_IGCIGjAGmAGpAIHQ,AeKA8CBRA,AdFA6BBAJIkOImA,AJCAhHBaAIjB,AIAAKCAfLAiHBBDImc,AeHBMGBaOIqF,AjCBFMBNGBUMIrA,AkHBDMBSMBZB,BCHBLCBQLIrD,AgABBBBJLBOKInQ,Aj'
  + 'ABABBHIBWY,ANJAhHAlLAoiA8BA_ABFABIABYI,AfJAiGAjCAnCAtZAyQA6IBDA,AVgAbYAxABBBBJA,AUIAdPAgHAoIBXZ,AKhAfH,AA5AIPBCCBYZ,AMZ,AAEACjAHBALABZF,ABDANIAhD,AOHA'
  + 'PJATEAiJAkAApABYFBaC,AHBAKZAUMAoBAqABDCBbA,AEQAQAAWFAcSAgDAiAAnA,AFPALTAXAAmABCA,AJMAPHAQCBbH,AAiAHPAXDAcBAhHA_BBXABaH,AVAAYGBDEBZG,AMCANAAZFAddAiBBAC'
  + 'BCD,AACACTAaEBWA,ABCAJAANJAbKBBABVABYC,ALAAQBBTKBXB,AFOAKEAOAAWJBRJ,ADOAJBAPAAVAAcABQABbA,AHFAIB,AAR,,AAAACD,ABA,AFAAIA,,,,,,,,,,,,,,AFB,AEAAGIAJB,AID'
  + ',IlFInJ,IpH,IoH,InH,AIGImA,AJB,,AHA,,IlPIpB,IoB,InH,,,,AIIIoH,AIA,IlO,,IiQInF,IjI,IkCIpS,,IeAIhQIoD,IcIIpA,,IpV,,,,IkG,,IqN,IlH,IjBIpH,ImE,InK,,IqG,Io'
  + 'H,IrB,IkI,IlHIpB,,ImBIrA,,,IoG,IkEImK,IhR,IcZIgAIlH,IiIInD,ImH,,,,,IkA,IlE,,A6GA_AImCInA,A5AA8BA-E,A7BA9DInB,ASHA5E,A8A,A4DIlNInB,A7B,A3C,,A2H,,ASEA3E'
  + 'A4IIeBImFIpA,A4AIlFIqB,A1HIfEIrA,A0DA4AIcSIgS,IjKIni,,ASHA2HIdIIgAIiA,IjBImAIpQ,A3IIkDIlA,A3A,A1DIlH,ImA,A4HA7HIcB,AWBAYBAb4AjAAlYAq4AyQA3EA6CIdA,ASHA'
  + 'VAAXAAZoA2CA5H,ImA,A8DIcI,IcA,A6HIlA,A3BB2A,A4BA7BB3CIcC,B4BIdBIlH,ASHA5GB2BB5I,B0I,A4BB1B,A7H,A6GA8F,ATAA9F,,B5AIlH,ASHB2CB3AB6B,A-DB1BB5A,A_AB0B,,A_'
  + 'J,IhI,ARHIiR,ATABBJIlC,AQDASBB6E,BCIB5DB7CIgI,BCAB4DIhA,ASHB2K,ATAB0K,BzC,AQKAVOBxJB2A,ATDAYPBDHB0A,AXHBxA,ARBAaH,AbH,ASAAcH,AdH,AWHAeG,ARHAfDBCB,AVEA'
  + 'YPBDCImC,ASDAXHInA,ATAAaHBaE,AbHBZC,AcDBYCBxHImH,AdBBDCBVRByG,AWGBTJBzN,AREBRJB10InG,AVBAYOBPJIoF,AXFBNJIpE,AaEBLJIqE,AbBBKBBNAIrE,BIIBzAB1QB7AIkR,BGI'
  + ',BBJBDABGABaEIlCImA,A_I,A6TBAJ,A3NA5BA9R,A1J,AyHAzIA9ABTYIcJ,AxCAzABUZ,ASHA1KBTAIdD,AvGAwAA0CImC,AtIAzCA3A,AqSAuAAwDA1AIlAInI,AoOAxB,AmPAtE,AjXAsDAuC,'
  + 'ATAAiHArCBIBBNZ,ASHAgPAqBA6CBHABLJBYR,AePBKABOABQABWIIlB,ATHAcPBVIBYAImA,AZTAoBBVAB5L,A6BBx5B7C,AUNAYFAmL,AWLAjSAuRAxAAzIA7ZA_AB0g,AZDAbBAiBAoZAsIAyAA'
  + '2QA6B,ASDAaBAgIAvA,AFJAHAAJgARCAeI,AAgAPJATBAdA,ANJAUA,ALJ,AKBASCBxgB4Z,AJBALAAQKByo,AIBAOI,AGJAMIBzCB5JB7A,AFBALIBxJB0KB2Q,AEBAGAAKI,ACJAJA,ABC,AACAC'
  + 'AAVI,AUIIpR,AUAImHInCIoA,IqJ,ARJ,AACAPBIrA,AOBAQA,ANAInB,AMA,,AJBImH,ADJAGLAIB,ACAAFEE2MFBBFLIG14G9fHixHr5HzH,AANAEDBHQFAAFMIG1QG5bHhAHpJH0HInC,ACLBIA'
  + 'E1EE4BFNAFQBG2QHBBHjSHrOHtIHxI,AGABLXFPAG3IHgBHiBHqHHyB,BOHE0FG4HHhAHoK,BKHBQRE2AG3BG6RHBHHkMHtD,ACABIMBTAEzFF0QHmAImN,AAABPHBQIBYPBbHF0AF2AG7I,BSHBWP'
  + 'BaHG8gHoMHzH,BQPBTXErREyHG9YHxGH0B,EuHG-RHCFHjDHwFHyF,BHGBJHBLPBNDEtAExHFmCHDEHqB,BIDBOBEvPFnAG4JHABHEFImC,BGHBKHHBBHFNHhCHpAH0C,EtHEzHE3JF2EG5BHHGHgB'
  + 'HiBH1B,BPHBYMBbHE0OE2AE5EFlAF3EG6DHIOHKCHTp,BFHBNPBSHBWPBaHE6DFmFF4AHL4HcP,BQPBTXEyHE4CG7GHOIHgJITDIdU,EmvEsCEuHE2JE-CE_AFDBFMJFiNF4JHbHHePIUE,BJHBLPE'
  + 'xHE7AFCAFRYFXgFgIFlDFnCFpSG8EHGAHKEHZJHhA,BZFEvPE2AFhHFkDFoDG6BHLF,BGHBKHBYEIVC,EsPEzPFpIHJAHMEHaHIWDIeP,BPBBbCE1DE5eFeWFnAFpAHNEHZHHhH,BFFBNPBSBBWJBa'
  + 'BE9GFaZFiCHOMHYHHcJIXE,BHHBQIBTQEyHE-GFXBG-NHQFHgHIYH,ElyEuHE_FFVKFYAFbHFcJG7BG9CHbAHdQ,BLPExHE2HE4GFAMFCCFDAFUAFaHG8BHREHeP,BINEvPE1HE3HFZHFdAFhEHSEI'
  + 'ZHIgH,A_YBGCBKGBPHElCEniG0JG2AHPAHTEHbW,A_ABQHEmCEsPEzPE5KE8AFYHFcHFfIGaJHAEHUcHaHINHIeI,BFABRPE7BFThFiKGcCG_BHBDHZHHhHIfH,BNOBqPB1PCnXCz4C7CC8ADBCDxC'
  + 'EUBEnAEpQFRGFSBFkDFyBGfZGqDHYH,BHABTPBpHCfECqHCrAC0mC5KDAHDwDEVGEddEqPEyGFKCFQFFTAFVQFwIGjBGoIGrJHCDHgHIMDIYH,EWEEcGEhEEuHFJCFLhFWJFbEFjAFlBGgQGkYGpB,'
  + 'BLJBVHCgDC_HDzAEXDEkrExFE2CFaCGmQHDHHVXHePHqH,BWHBoHChECzFC5BDyBEYDEbFEiKEvOE1BE3AFMYFXCFZAGoAHEHHUHHbPHpGHrDIXAIZPIgH,BMABPDCrFC-GDvBESSEZLFNQFSBHdGH'
  + 'i0HzE,BQDCsQC9FEQKEsMEzIFNAFPAFYAFcIHaFHxLH0AINM,BOABRMBXEDBEEdIEliE0AHBEHCAHTEHZEHhCHuSIPCIfE,BqBB1LCmaC0AC2IC8DDCDESAEdAHFDHYDHtCH0BIMCIQBIbD,BTKBpC'
  + 'CiCCqBCyAC7CDACERAEqJHGiHLBHPZHgCHrJH14H9AIAQIIQIRiIXKIcCIeCIhKIkQ,BYBDDBElQEpBEuBExAG_JHCBHMAHOAHjQHnIHuAH2IIWBIdB,BVABZABnACmACpAC6AC_AEnIEqAEtAG5oH'
  + 'DAHSAHVQHeIIQA';

const BLOCK = 512, STRIP = 2240; // m: sectors culled together, and the width of a strip with a draw call of its own
const ROAD_BAND = 1.6; // a far road's band over its paving: room for a soft edge
const GROUP = 32; // the playable land's own trees are gathered in cells of this size
const hash = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

/** Rectangles of woodland outside the playable land: { x0, z0, x1, z1 } in metres. */
export function outerWoods() {
  const woods = [];
  WOODS.split(',').forEach((row, j) => {
    for (let k = 0; k < row.length; k += 3) {
      const [a, b, size] = [0, 1, 2].map(n => LETTERS.indexOf(row[k + n]));
      const x0 = WOODS_X + (a * 64 + b) * CELL, z0 = WOODS_Z + j * CELL;
      woods.push({ x0, z0, x1: x0 + ((size >> 3) + 1) * CELL, z1: z0 + ((size & 7) + 1) * CELL, height: 12.5 });
    }
  });
  return woods;
}

/** 32 m cells of the playable land with a building in or beside them. */
function townCells(world, w, h) {
  const { minX, minZ } = world.bounds, town = new Uint8Array(w * h);
  for (const { poly } of world.course.buildings ?? []) {
    const c = Math.floor((poly[0][0] - minX) / GROUP), r = Math.floor((poly[0][1] - minZ) / GROUP);
    for (let j = Math.max(0, r - 1); j <= Math.min(h - 1, r + 1); j++) for (let i = Math.max(0, c - 1); i <= Math.min(w - 1, c + 1); i++) town[j * w + i] = 1;
  }
  return town;
}

// Where the map's own lines stop at the edge of a surveyed area the road goes on: traced on the public
// aerial from that end to the next crossroads or the edge of the land. Width and paving are those of the
// road it continues; the last one starts at a frontage road and is gravel.
const ONWARD = [
  [[-960, 3842], [-2580, 3913], [-2660, 3921], [-2700, 3935], [-2750, 3962]], // frontage road north of US 36
  [[-960, 3867], [-1148, 3873], [-1940, 3912], [-2200, 3921], [-2400, 3934], [-2479, 3952], [-2579, 3981], [-2659, 4017], [-2749, 4064]], // US 36 westbound
  [[-960, 3890], [-1480, 3917], [-2100, 3941], [-2300, 3954], [-2480, 3979], [-2580, 4012], [-2660, 4043], [-2750, 4094]], // US 36 eastbound
  [[-960, 3966], [-1480, 3971], [-1790, 3999]], // lane south of US 36
  [[-1472, -1062], [-1911, -1047], [-2442, -1033], [-2750, -1030]], // MO 190
  [[-1472, 20], [-1548, -6], [-1661, -55], [-1707, -91], [-1865, -240], [-1980, -334], [-2111, -441], [-2394, -580], [-2490, -618], [-2588, -677], [-2745, -771]], // Old Highway 190
  [[-1472, -2652], [-1992, -2635], [-2567, -2606], [-2750, -2603]], // Liv 228
  [[-2651, 916], [-2650, 700], [-2656, -150]], // Liv 233 north
  [[-2661, 2196], [-2658, 2236]], // Liv 233 south
  [[-1593, 2196], [-1864, 2210], [-2750, 2236]], // Liv 256
  [[3002, 4244], [3003, 4450], [3012, 4754]], // Route CC
  [[4646, 4244], [4649, 4400], [4650, 4502], [4661, 4514], [4900, 4514]], // Liv 251 south
  [[4616, 404], [4617, 122], [4606, -1146]], // Liv 251 north
  [[-1843, 3878], [-1847, 3141], [-1864, 2806], [-1873, 2216]], // gravel road north of US 36
];

// Paving of a far road: 0 to 7 is asphalt from new to bleached, in the tone the street itself has (roads.js).
const CONCRETE = 8, SEAL = 9, BARE_SEAL = 10, GRAVEL = 11;
function farPaving({ surface = 'asphalt', vergeProfile, seal, ...road }) {
  if (vergeProfile === 'county-gravel' || surface === 'gravel') return GRAVEL;
  if (surface === 'concrete') return CONCRETE;
  if (vergeProfile === 'worn-seal' || seal === 'chip') return roadTone(road) > 0.7 ? BARE_SEAL : SEAL;
  return Math.round((roadTone(road) ?? 0.5) * 7);
}

/** A line with a point at least every 32 m. */
function spaced(line) {
  const pts = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / GROUP);
    for (let k = 1; k <= n; k++) pts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]);
  }
  return pts;
}

/** Highways, through roads and country lanes for the far view: { pts, half, paving, onward }; not the streets of the town. */
export function farRoads(world) {
  const { minX, minZ, maxX, maxZ } = world.bounds, w = Math.ceil((maxX - minX) / GROUP), h = Math.ceil((maxZ - minZ) / GROUP);
  const town = townCells(world, w, h), out = [];
  for (const road of world.course.roads ?? []) {
    const { kind, width, pts: line } = road;
    const highway = /^(motorway|trunk|primary)/.test(kind);
    if (!highway && !/^(secondary|tertiary|unclassified|residential)/.test(kind) || line.length < 2) continue;
    const pts = spaced(line);
    const built = pts.filter(([x, z]) => town[Math.floor((z - minZ) / GROUP) * w + Math.floor((x - minX) / GROUP)]).length;
    if (!highway && built > pts.length * 0.35) continue;
    out.push({ pts, half: width / 2, paving: farPaving(road) });
  }
  if (!hasLandFields(world.course)) return out;
  for (const line of ONWARD) {
    const [x, z] = line[0], ends = ({ pts }) => [pts[0], pts.at(-1)].some(p => Math.hypot(p[0] - x, p[1] - z) < 12);
    const road = world.course.roads.find(ends) ?? { width: 6.6, surface: 'gravel' };
    out.push({ pts: spaced(line), half: road.width / 2, paving: farPaving(road), onward: true });
  }
  return out;
}

/** The woods, groves and hedgerows of the playable land, from its tree records; yard and street trees left out. */
export function plantedWoods(world) {
  const { trees, bounds: { minX, minZ, maxX, maxZ } } = world;
  if (!trees?.length) return [];
  const w = Math.ceil((maxX - minX) / GROUP), h = Math.ceil((maxZ - minZ) / GROUP);
  const count = new Uint16Array(w * h), town = townCells(world, w, h), cells = new Map();
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i], z = trees[i + 1], tall = trees[i + 2], reach = Math.min(5, trees[i + 3]);
    const c = Math.floor((x - minX) / GROUP), r = Math.floor((z - minZ) / GROUP);
    if (tall < 5 || c < 1 || r < 1 || c >= w - 1 || r >= h - 1 || town[r * w + c]) continue;
    const k = r * w + c, cell = cells.get(k);
    count[k]++;
    if (!cell) cells.set(k, { x0: x - reach, z0: z - reach, x1: x + reach, z1: z + reach, height: tall });
    else {
      cell.x0 = Math.min(cell.x0, x - reach); cell.x1 = Math.max(cell.x1, x + reach);
      cell.z0 = Math.min(cell.z0, z - reach); cell.z1 = Math.max(cell.z1, z + reach);
      cell.height += tall;
    }
  }
  const woods = [], kept = [];
  for (const [k, cell] of cells) {
    let around = 0;
    for (const row of [-w, 0, w]) for (const side of [-1, 0, 1]) around += count[k + row + side];
    if (around < 6) continue;
    cell.height = 0.86 * cell.height / count[k];
    cells.set(k, cell);
    kept.push(k);
  }
  for (const k of kept.sort((a, b) => a - b)) {
    const cell = cells.get(k), last = woods.at(-1), deep = c => c.z1 - c.z0 > 0.7 * GROUP;
    // One hull for neighbours in a row that are both full, or of much the same depth.
    if (last?.key === k - 1 && last.x1 - last.x0 < 3 * GROUP
      && (deep(last) && deep(cell) || Math.abs(last.z0 - cell.z0) < 6 && Math.abs(last.z1 - cell.z1) < 6)) {
      last.x1 = Math.max(last.x1, cell.x1); last.z0 = Math.min(last.z0, cell.z0); last.z1 = Math.max(last.z1, cell.z1);
      last.height = (last.height + cell.height) / 2; last.key = k;
    } else woods.push({ ...cell, key: k, near: true });
  }
  return woods;
}

/**
 * `tiles`: { x0, z0, x1, z1, scenic } of the whole ground; `heightAt(x, z, scenic)`; `tileRange`: the distance up to
 * which the ground tiles draw themselves; `treeRange`: the same for the trees.
 */
export function farLandGeometry(tiles, heightAt, woods, roads = []) {
  const steps = roads.reduce((sum, { pts }) => sum + pts.length, 0);
  const most = tiles.length * 170 + woods.length * 9 + steps * 4, blocks = new Map();
  const positions = new Float32Array(most * 3), rects = new Int16Array(most * 4), crowns = new Uint8Array(most);
  const indices = new Uint32Array(tiles.length * 600 + woods.length * 36 + steps * 6);
  let count = 0, drawn = 0, opened = 0;
  const strips = [];
  const triangle = (a, b, c) => { indices[drawn++] = a; indices[drawn++] = b; indices[drawn++] = c; };
  const block = (x, z) => {
    const strip = Math.max(0, Math.min(3, Math.floor((x - WOODS_X) / STRIP)));
    const key = strip * 4096 + Math.floor((z - WOODS_Z) / BLOCK) * 64 + Math.floor((x - WOODS_X) / BLOCK);
    if (!blocks.has(key)) blocks.set(key, { key, strip, tiles: [], woods: [], roads: [] });
    return blocks.get(key);
  };
  for (const t of tiles) block(t.x0, t.z0).tiles.push(t);
  for (const w of woods) block(w.x0, w.z0).woods.push(w);
  // Each road in one run per tile, so that it folds away with the tile under it.
  let under = tiles[0];
  const holds = (t, x, z) => x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1;
  for (const { pts, half, paving, onward } of roads) {
    let run = null;
    for (let i = 1; i < pts.length; i++) {
      const x = (pts[i - 1][0] + pts[i][0]) / 2, z = (pts[i - 1][1] + pts[i][1]) / 2;
      const tile = holds(under, x, z) ? under : tiles.find(t => holds(t, x, z));
      if (!tile) { run = null; continue; }
      under = tile;
      if (run?.tile !== tile) block(tile.x0, tile.z0).roads.push(run = { tile, pts, half, paving, onward, from: i - 1, to: i });
      run.to = i;
    }
  }
  const vertex = (x, y, z, rect, crown) => {
    const p = count * 3;
    positions[p] = x; positions[p + 1] = y; positions[p + 2] = z;
    if (rect) rects.set(rect, count * 4);
    crowns[count] = crown;
    return count++;
  };
  // Walls between two hulls are never seen.
  const filled = new Uint8Array(1024 * 1024), at = (x, z) => (Math.floor((z - WOODS_Z) / CELL) & 1023) * 1024 + (Math.floor((x - WOODS_X) / CELL) & 1023);
  for (const w of woods) for (let z = w.z0 + 6; z < w.z1; z += CELL) for (let x = w.x0 + 6; x < w.x1; x += CELL) filled[at(x, z)] = 1;
  const buried = ([ax, az], [bx, bz]) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / CELL)), ox = 5 * Math.sign(bz - az), oz = -5 * Math.sign(bx - ax);
    for (let i = 0; i < n; i++) if (!filled[at(ax + (bx - ax) * (i + 0.5) / n + ox, az + (bz - az) * (i + 0.5) / n + oz)]) return false;
    return true;
  };
  const playable = tiles.filter(t => !t.scenic);
  const bordering = t => playable.some(p => p.x0 <= t.x1 && p.x1 >= t.x0 && p.z0 <= t.z1 && p.z1 >= t.z0);
  const axis = (a, b, step) => { const out = [a]; for (let v = a + step; v < b - step / 4; v += step) out.push(v); out.push(b); return out; };
  const edging = new Set(tiles.filter(t => t.scenic && bordering(t))), edges = [...edging], spacing = t => edging.has(t) ? 32 : 64;
  // Height of the coarse grid of a tile, on the triangle drawn there.
  const coarse = (t, x, z) => {
    const cell = (list, v) => { let i = 1; while (i < list.length - 1 && list[i] < v) i++; return [list[i - 1], list[i]]; };
    const step = spacing(t), [x0, x1] = cell(axis(t.x0, t.x1, step), x), [z0, z1] = cell(axis(t.z0, t.z1, step), z);
    const u = (x - x0) / (x1 - x0), v = (z - z0) / (z1 - z0);
    const b = heightAt(x1, z0, t.scenic), c = heightAt(x0, z1, t.scenic);
    if (u + v <= 1) { const a = heightAt(x0, z0, t.scenic); return a + u * (b - a) + v * (c - a); }
    const d = heightAt(x1, z1, t.scenic);
    return d + (1 - u) * (c - d) + (1 - v) * (b - d);
  };
  for (const { strip, tiles: land, woods: hulls, roads: runs } of [...blocks.values()].sort((a, b) => a.key - b.key)) {
    if (strips.at(-1)?.strip !== strip) { strips.push({ strip, parts: [], from: drawn, to: drawn }); opened = drawn; }
    for (const t of land) {
      const step = spacing(t), border = step === 32;
      const xs = axis(t.x0, t.x1, step), zs = axis(t.z0, t.z1, step), nx = xs.length, first = count;
      const rect = t.scenic ? null : [t.x0, t.z0, t.x1, t.z1];
      for (const z of zs) for (const x of xs) vertex(x, heightAt(x, z, t.scenic), z, rect, 0);
      for (let j = 1; j < zs.length; j++) for (let i = 1; i < nx; i++) {
        const d = first + j * nx + i, c = d - 1, b = d - nx, a = b - 1;
        triangle(a, c, b); triangle(b, c, d);
      }
      if (!border) continue;
      // A skirt hides the joint with finer or coarser ground; two tiles with the same grid have none.
      const skirt = (line, ox, oz) => {
        const meets = line.slice(1).every((v, i) => {
          const x = (positions[v * 3] + positions[line[i] * 3]) / 2 + ox, z = (positions[v * 3 + 2] + positions[line[i] * 3 + 2]) / 2 + oz;
          return edges.some(o => o !== t && holds(o, x, z) && (o.x0 - t.x0) % 32 === 0 && (o.z0 - t.z0) % 32 === 0);
        });
        if (meets) return;
        const low = line.map(i => vertex(positions[i * 3], positions[i * 3 + 1] - 14, positions[i * 3 + 2], rect, 0));
        for (let i = 1; i < line.length; i++) { triangle(line[i - 1], low[i - 1], line[i]); triangle(line[i], low[i - 1], low[i]); }
      };
      const nz = zs.length, row = j => xs.map((_, i) => first + j * nx + i), column = i => zs.map((_, j) => first + j * nx + i);
      skirt(row(0), 0, -1); skirt(row(nz - 1), 0, 1); skirt(column(0), -1, 0); skirt(column(nx - 1), 1, 0);
    }
    for (const { tile: t, pts, half, paving, onward, from, to } of runs) {
      // One past the map's own lines is the only road there, near or far.
      const rect = onward ? null : [t.x0, t.z0, t.x1, t.z1], wide = half * ROAD_BAND;
      const spots = [];
      for (let i = from; i <= to; i++) {
        const [x, z] = pts[i];
        spots.push([x, coarse(t, Math.min(t.x1, Math.max(t.x0, x)), Math.min(t.z1, Math.max(t.z0, z))) + 0.3, z]);
      }
      // A straight, even stretch is one piece: every spot left out is within a metre of it, or two in height.
      const straight = (a, b) => {
        for (let i = a + 1; i < b; i++) {
          const k = (i - a) / (b - a);
          if (spots[i].some((v, n) => Math.abs(spots[a][n] + (spots[b][n] - spots[a][n]) * k - v) > (onward ? 0.3 : n === 1 ? 2 : 1))) return false;
        }
        return true;
      };
      for (let i = from, last = from; i <= to; i++) {
        if (i > from && i < to && straight(last - from, i + 1 - from)) continue;
        const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az) || 1;
        const [x, y, z] = spots[i - from], nx = -(bz - az) / l * wide, nz = (bx - ax) / l * wide;
        const right = vertex(x + nx, y, z + nz, rect, 4 + 2 * paving), left = vertex(x - nx, y, z - nz, rect, 3 + 2 * paving);
        if (i > from) { triangle(right - 2, right, left - 2); triangle(left - 2, right, left); }
        last = i;
      }
    }
    for (const w of hulls) {
      const rect = w.near ? [w.x0, w.z0, w.x1, w.z1].map(Math.round) : null;
      const corners = [[w.x0, w.z0], [w.x1, w.z0], [w.x1, w.z1], [w.x0, w.z1]];
      const foot = [], top = [];
      let within = 0;
      for (const [x, z] of corners) {
        const y = heightAt(x, z, !w.near);
        foot.push(vertex(x, y - 1, z, rect, 1));
        // Low along the outside of a wood, where the crowns reach down, and full height within.
        const inside = filled[at(x - 6, z - 6)] && filled[at(x + 6, z - 6)] && filled[at(x + 6, z + 6)] && filled[at(x - 6, z + 6)];
        if (inside) within++;
        // An open side leans in, so that a wood on the skyline ends in a slope and not in a wall.
        const open = (dx, dz) => !filled[at(x + dx, z + dz)], sx = x === w.x0 ? 1 : -1, sz = z === w.z0 ? 1 : -1, lean = 0.38 * w.height;
        const ix = open(-6 * sx, 6 * sz) && open(-6 * sx, -6 * sz) ? sx * Math.min(lean, 0.45 * (w.x1 - w.x0)) : 0;
        const iz = open(6 * sx, -6 * sz) && open(-6 * sx, -6 * sz) ? sz * Math.min(lean, 0.45 * (w.z1 - w.z0)) : 0;
        top.push(vertex(x + ix, y + w.height * (inside ? 0.76 + 0.40 * hash(x, z) : 0.40 + 0.34 * hash(x, z)), z + iz, rect, 2));
      }
      if (within > 1) { triangle(top[0], top[3], top[1]); triangle(top[1], top[3], top[2]); }
      else {
        const mx = (w.x0 + w.x1) / 2, mz = (w.z0 + w.z1) / 2;
        const crown = vertex(mx, heightAt(mx, mz, !w.near) + w.height * (0.96 + 0.20 * hash(mz, mx)), mz, rect, 2);
        for (let i = 0; i < 4; i++) triangle(top[(i + 1) % 4], top[i], crown);
      }
      for (let i = 0; i < 4; i++) {
        const n = (i + 1) % 4;
        if (buried(corners[i], corners[n])) continue;
        triangle(foot[i], top[i], foot[n]); triangle(foot[n], top[i], top[n]);
      }
    }
    addBatch(strips.at(-1).parts, drawn - opened);
    strips.at(-1).to = drawn;
  }
  const position = new THREE.BufferAttribute(positions.slice(0, count * 3), 3);
  const aFar = new THREE.BufferAttribute(rects.slice(0, count * 4), 4), aCrown = new THREE.BufferAttribute(crowns.slice(0, count), 1);
  return strips.map(({ parts, from, to }) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', position);
    geometry.setAttribute('aFar', aFar);
    geometry.setAttribute('aCrown', aCrown);
    geometry.setIndex(new THREE.BufferAttribute(indices.slice(from, to), 1));
    return { geometry, parts };
  });
}

/** Takes the place of the flat plate under the apron (`plate`, terrain.js). */
export function createFarLand(world, plate, uniforms, { tiles, heightAt, tileRange, treeRange, photo }) {
  const woods = hasLandFields(world.course) ? outerWoods().concat(plantedWoods(world)) : plantedWoods(world);
  const strips = farLandGeometry(tiles, heightAt, woods, farRoads(world));
  const viewer = new THREE.Vector4(0, 0, tileRange, treeRange);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    defines: { ...(photo ? { SCENIC_PHOTO: 1 } : {}), ...(uniforms.tLawn.value && uniforms.tFinish.value && uniforms.tGrain.value ? { GROUND_MATERIALS: 1 } : {}) },
    uniforms: { ...uniforms, uViewer: { value: viewer }, uVegSeason: vegUniforms().uVegSeason },
    vertexShader: /* glsl */ `
      attribute vec4 aFar;
      attribute float aCrown;
      uniform vec4 uViewer;
      varying vec3 vWorld;
      varying float vCrown;
      void main() {
        vWorld = position;
        vCrown = aCrown;
        // A road lies on the ground: drawn a little nearer along the line of sight, so that depth can tell them apart.
        gl_Position = projectionMatrix * viewMatrix * vec4(aCrown > 2.5 ? mix(position, cameraPosition, 0.004) : position, 1.0);
        // Near the viewer the tiles and the trees stand here themselves.
        vec2 off = max(max(aFar.xy - uViewer.xy, uViewer.xy - aFar.zw), 0.0);
        if (aFar.x < aFar.z && length(off) <= (aCrown > 0.0 && aCrown < 2.5 ? uViewer.w : uViewer.z)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir, uSunColor, uAmbient, uFogColor;
      uniform float uFogDensity, uCloud, uSnow;
      uniform vec4 uVegSeason;
      varying vec3 vWorld;
      varying float vCrown;
      ${NOISE_GLSL}
      ${SCENIC_GLSL}
      ${PAVING_GLSL}
      ${LAWN_GLSL}
      ${SCENIC_SURFACE_GLSL}
      ${ATMOSPHERE_GLSL}
      ${FAR_LAND_GLSL}
      // A wood from a distance: rounded crowns along the top, light on them and shade between the trunks.
      vec3 farWood(vec2 p, vec3 face, float footprint) {
        float upright = 1.0 - smoothstep(0.45, 0.75, abs(face.y));
        vec2 q = vec2(p.x + 0.7 * p.y, p.y - 0.7 * p.x);
        float crowns = vnoise(q * 0.13) * 0.62 + vnoise(q * 0.41 + 7.0) * 0.38;
        float up = vCrown - 1.0;
        float seen = 1.0 - smoothstep(3.0, 11.0, footprint);
        float clump = mix(vnoise(p * 0.045) * 0.55 + vnoise(p * 0.11 + 5.0) * 0.45, vnoise(p * 0.17) * 0.6 + vnoise(p * 0.52 + 3.0) * 0.4, seen);
        vec3 leaf = mix(vec3(0.062, 0.096, 0.024), vec3(0.142, 0.196, 0.052), clump);
        float turn = smoothstep(1.7, 2.1, uVegSeason.x) * (1.0 - smoothstep(2.9, 3.1, uVegSeason.x));
        leaf = mix(leaf, mix(vec3(0.20, 0.13, 0.045), vec3(0.30, 0.15, 0.04), clump), 0.7 * turn);
        leaf = mix(vec3(0.150, 0.125, 0.100) * (0.7 + 0.6 * clump), leaf, clamp(uVegSeason.y, 0.0, 1.0));
        float lit = mix(0.72 + 0.36 * max(0.0, dot(face, uSunDir)), (0.46 + 0.44 * smoothstep(0.05, 0.75, up)) * (0.86 + 0.34 * max(0.0, dot(face, uSunDir))), upright);
        // Scalloped along the top: the crowns behind show lighter over those in front.
        lit = mix(lit, 0.98, upright * smoothstep(0.0, 0.10, up - 0.50 - 0.46 * crowns));
        return leaf * lit;
      }
      void main() {
        vec2 p = vWorld.xz, dx = dFdx(p), dy = dFdy(p);
        vec3 face = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        face *= sign(dot(face, cameraPosition - vWorld));
        float range = distance(cameraPosition, vWorld);
        vec3 land = vec3(0.150, 0.180, 0.070);
        #ifdef SCENIC_PHOTO
        land = scenicColor(p);
        #ifdef GROUND_MATERIALS
        land = scenicGround(p, land, range, dx, dy, clamp(uCloud, 0.0, 1.0));
        #endif
        #endif
        float blur = length(dx) + length(dy);
        if (vCrown > 2.5) {
          float paving = floor((vCrown - 3.0) * 0.5 + 0.01), across = abs(vCrown - 3.5 - 2.0 * paving) * 2.0;
          vec3 road = paving > 10.5 ? ${paveVec(PAVING.countyGravel)} : paving > 9.5 ? ${paveVec(PAVING.sealBare)}
            : paving > 8.5 ? ${paveVec(PAVING.sealDark)} : paving > 7.5 ? ${paveVec(PAVING.concrete)} : mix(${paveVec(PAVING.asphaltNew)}, ${paveVec(PAVING.asphaltOld)}, paving / 7.0);
          float soft = clamp(fwidth(vCrown) * 2.0, 0.10, ${(1 - 1 / ROAD_BAND).toFixed(3)});
          land = mix(land, road, 1.0 - smoothstep(${(1 / ROAD_BAND).toFixed(3)} - soft, ${(1 / ROAD_BAND).toFixed(3)} + soft, across));
        } else if (vCrown > 0.0) land = farWood(p, face, blur);
        // Near the end of the camera's range: the fields that the sky dome goes on with.
        float away = distance(cameraPosition.xz, p);
        if (away > ${FAR_LAND.from.toFixed(1)}) land = mix(land, farFields(p, blur), smoothstep(${FAR_LAND.from.toFixed(1)}, ${FAR_LAND.to.toFixed(1)}, away));
        gl_FragColor = vec4(mix(landLit(land), uFogColor, aerialHaze(range, cameraPosition.y, vWorld.y, uFogDensity)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const rim = plate.material; // the strips round the border keep it
  plate.material = material;
  strips.forEach(({ geometry, parts }, i) => {
    const mesh = i ? new THREE.Mesh(geometry, material) : plate;
    mesh.geometry = geometry;
    batchCityMesh(mesh, parts);
    const box = parts.reduce((all, part) => all.union(part.box), new THREE.Box3());
    geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    if (!i) return;
    mesh.name = 'far land';
    mesh.matrixAutoUpdate = false;
    plate.add(mesh);
  });
  return {
    view(x, z) { viewer.x = x; viewer.y = z; },
    dispose() { rim.dispose(); },
  };
}
