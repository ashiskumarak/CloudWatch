#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { CloudWatch3Stack } from '../lib/cloudwatch3-stack';

const app = new cdk.App();
const account = process.env.CDK_DEFAULT_ACCOUNT;

// EC2 instance IDs per region
const ec2InstancesPerRegion: Record<string, string[]> = {
 'ap-south-1': ['i-0f0b7535ac0f42e01'],//master
//  'us-east-1': ['i-0102fb1c9f742dabc'],//dev default
 'us-west-2': ['i-0c453ec83c7a80005'] 
};

Object.entries(ec2InstancesPerRegion).forEach(([region, instanceIds]) => {
  new CloudWatch3Stack(app, `CloudWatch3Stack-${region}`, {
    env: { account, region },
    ec2InstanceIds: instanceIds,
  });
});

