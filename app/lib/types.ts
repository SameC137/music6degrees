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
  }
  



  export interface Recording {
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
    last_updated?: Date
    ended: boolean
    begin_area?: number
    end_area?: number
  }
  

  export interface Release {
    id: number
    gid: string
    name: string
    sort_name: string
    begin_date_year: number
    begin_date_month: number
    begin_date_day: number
    end_date_year?: Date
    end_date_month: Date
    end_date_day?: Date
    type: number
    area: number
    gender: number
    comment: string
    edits_pending: number
    last_updated?: Date
    ended: boolean
    begin_area?: number
    end_area?: number
  }
  