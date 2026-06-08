export interface Artist {
    id: number
    gid: string
    name: string
    sort_name: string
    begin_date_year: number
    begin_date_month: number
    begin_date_day: number
    end_date_year?: Date
    end_date_month?: Date
    end_date_day?: Date
    type: number
    area: number
    gender: number
    comment: string
    edits_pending: number
    last_updated: string
    ended: boolean
    begin_area?: number
    end_area?: number   
    artist_type?: ArtistType
    artist_tags?: ArtistTag[]
  }

  export interface ArtistType {
    id: number
    name: string
    parent?: number
    child_order: number
    description: string
    gid: string
  }
  
  export interface ArtistTag {
    tag_ref: TagRef
    count:number
  }
  
  export interface TagRef {
    name: string
  }
  

export interface CreditDetails {
    id: number
    name: string
    artist_count: number
    ref_count: number
    created: string
    edits_pending: number
    gid: string
  }
  
  export interface RecordingIsrc {
    id: number
    isrc: string
  }
  
  export interface Recording {
    id: number
    gid: string
    name: string
    artist_credit: number
    length?: number
    comment: string
    edits_pending: number
    last_updated: string
    video: boolean
    credit_details?: CreditDetails
    isrcs?: RecordingIsrc[]
  }
  
  
  export interface Release {
    id: number
    gid: string
    name: string
    artist_credit: number
    release_group: number
    status: number
    packaging?: number
    language?: number
    script?: number
    barcode?: string
    comment: string
    edits_pending: number
    quality: number
    last_updated: string
    credit_details?: CreditDetails
  }
  